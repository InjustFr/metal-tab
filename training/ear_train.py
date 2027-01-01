import argparse
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import soxr
import torch
from torch.nn import functional as F

import amp
import clips
from ear import LATE, RATE, EarNet, heard, image, likelihood
from ear_data import EARS
from evalset import padded
from evaluate import playing

RUNS = Path("/home/user/runs")
HELD = RUNS / "ears_held.npz"
PER_CLIP = 120


def held() -> dict[str, np.ndarray]:
    if HELD.exists():
        return dict(np.load(HELD))
    rows = []
    for number, clip in enumerate(c for c in clips.load() if clips.split(c["player"], c["piece"]) == "val" and c["notes"]):
        rng = np.random.default_rng(number)
        notes = np.array(clip["notes"])[:, :6]
        pitches = np.array(clip["tuning"])[notes[:, 2].astype(int) - 1] + notes[:, 3].astype(int)
        samples = soxr.resample(clips.audio(clip).astype(np.float32), amp.RATE, RATE)
        group = f"{clip['source']}-{clip['kind']}-{playing(clip['name'])}"
        for index in rng.permutation(len(notes))[:PER_CLIP]:
            length, others = heard(notes, pitches, index)
            rows.append((image(samples, max(0, notes[index, 0] - LATE / 2), length, pitches[index], others), pitches[index], padded(clip["tuning"]), int(notes[index, 2]) - 1, group, clip["name"]))
    names = ("image", "pitch", "tuning", "string", "group", "clip")
    made = {name: np.stack(values) for name, values in zip(names, zip(*rows, strict=True), strict=True)}
    np.savez(HELD, **made)
    return made


def report(net: EarNet, data: dict[str, np.ndarray]) -> dict[str, tuple[float, float]]:
    net.eval()
    guess = np.concatenate([likelihood(net, *(data[key][i : i + 256] for key in ("image", "pitch", "tuning"))) for i in range(0, len(data["pitch"]), 256)])
    fret = data["pitch"][:, None] - data["tuning"]
    blind = 1 / np.maximum(1, ((data["tuning"] > 0) & (fret >= 0) & (fret <= 24)).sum(1))
    right = guess.argmax(1) == data["string"]
    table = defaultdict(tuple)
    for group in np.unique(data["group"]):
        mine = data["group"] == group
        table[group] = (right[mine].mean(), blind[mine].mean())
    return dict(table)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    parser.add_argument("--epochs", type=int, default=4)
    parser.add_argument("--batch", type=int, default=128)
    parser.add_argument("--rate", type=float, default=3e-3)
    parser.add_argument("--width", type=int, default=32)
    parser.add_argument("--threads", type=int, default=3)
    parser.add_argument("--kinds", default="synthetic,real")
    parser.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    o = parser.parse_args()
    torch.set_num_threads(o.threads)
    torch.manual_seed(0)
    parts = [np.load(path) for path in sorted(EARS.glob("*.npz")) if path.name.startswith(tuple(o.kinds.split(",")))]
    data = {key: torch.from_numpy(np.concatenate([part[key] for part in parts])) for key in ("image", "pitch", "tuning", "string")}
    count = len(data["pitch"])
    net = EarNet(o.width).to(o.device)
    print("examples", count, "parameters", sum(p.numel() for p in net.parameters()), flush=True)
    optimiser = torch.optim.AdamW(net.parameters(), o.rate, weight_decay=0.05)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimiser, o.rate, total_steps=o.epochs * (count // o.batch + 1))
    began, running = time.time(), 1.0
    for epoch in range(o.epochs):
        net.train()
        for picks in torch.randperm(count).split(o.batch):
            values, pitch, tuning, string = (data[key][picks].to(o.device) for key in ("image", "pitch", "tuning", "string"))
            loss = F.cross_entropy(net(values.float() / 255, pitch, tuning), string)
            optimiser.zero_grad()
            loss.backward()
            optimiser.step()
            schedule.step()
            running = running * 0.99 + loss.item() * 0.01
        torch.save({"options": net.options, "weights": net.state_dict()}, RUNS / f"{o.name}.pt")
        print("epoch", epoch, round(time.time() - began), f"loss {running:.3f}", flush=True)
    for group, (right, blind) in report(net.cpu(), held()).items():
        print(f"{group} right {100 * right:.0f} blind {100 * blind:.0f}", flush=True)


if __name__ == "__main__":
    main()
