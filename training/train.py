import argparse
import json
import time
from pathlib import Path

import numpy as np
import torch
from torch.nn import functional as F
from torch.utils.data import DataLoader, IterableDataset

import evalset
from evaluate import activations, show, sweep
from features import HOP, RATE
from model import FRETS, PITCHES, STRINGS, TabNet
from shards import FRAMES, SHARDS

RUNS = Path("/home/user/runs")


def targets(notes: list[list[float]], tuning: list[int]) -> dict[str, np.ndarray]:
    onset = np.zeros((FRAMES, STRINGS, FRETS + 1), np.float32)
    sustain = np.zeros((FRAMES, STRINGS), np.int64) + FRETS
    mute = np.full((FRAMES, STRINGS), -1, np.float32)
    bend = np.full((FRAMES, STRINGS), -1, np.float32)
    pitch = np.zeros((2, FRAMES, PITCHES), np.float32)
    for start, end, string, fret, muted, rise in notes:
        s, f = int(string) - 1, int(fret)
        first, last = round(start * RATE / HOP), round(end * RATE / HOP)
        key = int(tuning[s]) + f - 24
        if last <= 0 or first >= FRAMES or f >= FRETS or not 0 <= key < PITCHES:
            continue
        begin, last = max(0, first), min(FRAMES, max(last, first + 1))
        sustain[begin:last, s] = f
        mute[begin:last, s] = muted
        bend[begin:last, s] = rise
        pitch[1, begin:last, key] = 1
        for offset, weight in ((-1, 0.5), (0, 1), (1, 0.5)):
            if 0 <= first + offset < FRAMES:
                row = onset[first + offset, s]
                row[f] = max(row[f], weight)
                pitch[0, first + offset, key] = max(pitch[0, first + offset, key], weight)
    onset /= np.maximum(onset.sum(2, keepdims=True), 1)
    onset[:, :, FRETS] = 1 - onset[:, :, :FRETS].sum(2)
    return {"onset": onset, "sustain": sustain, "mute": mute, "bend": bend, "pitch": pitch}


class Shards(IterableDataset):
    def __init__(self, prefixes: tuple[str, ...], batch: int, seed: int) -> None:
        self.prefixes, self.batch, self.seed = prefixes, batch, seed

    def __iter__(self):
        worker = torch.utils.data.get_worker_info()
        rng = np.random.default_rng((self.seed, worker.id if worker else 0))
        while True:
            paths = [p for p in SHARDS.glob("*.npy") if p.name.startswith(self.prefixes) and ".tmp" not in p.name]
            opened = [(np.load(p, mmap_mode="r"), json.loads(p.with_suffix(".json").read_text())) for p in rng.choice(paths, size=min(8, len(paths)), replace=False)]
            picks = rng.permutation([(i, j) for i, (_, labels) in enumerate(opened) for j, label in enumerate(labels) if "skip" not in label])
            for first in range(0, len(picks) - self.batch + 1, self.batch):
                items = []
                for i, j in picks[first : first + self.batch]:
                    label = opened[i][1][j]
                    values = np.array(opened[i][0][j], np.float32) / 255
                    if rng.random() < 0.3:
                        low = rng.integers(0, 230)
                        values[:, :, low : low + rng.integers(5, 40)] *= rng.uniform(0, 0.7)
                    items.append({"features": values, "tuning": np.array(evalset.padded(label["tuning"])), **targets(label["notes"], label["tuning"])})
                yield {key: torch.from_numpy(np.stack([item[key] for item in items])) for key in items[0]}


def loss(out: tuple[torch.Tensor, ...], batch: dict[str, torch.Tensor], emphasis: float) -> dict[str, torch.Tensor]:
    onset, sustain, mute, bend, pitch_onset, pitch = out
    present = (batch["tuning"] > 0)[:, None].float().expand(-1, onset.shape[1], -1)
    heat = -(batch["onset"] * onset.log_softmax(-1))
    heat = (heat[..., :FRETS].sum(-1) * emphasis + heat[..., FRETS]) * present
    held = F.cross_entropy(sustain.flatten(0, 2), batch["sustain"].flatten(), reduction="none").view_as(present) * present
    known, risen = (batch["mute"] >= 0).float(), (batch["bend"] >= 0).float()
    return {
        "onset": heat.sum() / present.sum() * 6,
        "sustain": held.sum() / present.sum(),
        "pitch": F.binary_cross_entropy_with_logits(pitch, batch["pitch"][:, 1]) * 8 + F.binary_cross_entropy_with_logits(pitch_onset, batch["pitch"][:, 0]) * 20,
        "mute": (F.binary_cross_entropy_with_logits(mute, batch["mute"].clamp(0), reduction="none") * known).sum() / (known.sum() + 1) * 0.1,
        "bend": ((bend - batch["bend"]).abs() * risen).sum() / (risen.sum() + 1) * 0.1,
    }


def blend(kept: torch.Tensor, new: torch.Tensor, count: torch.Tensor | int) -> torch.Tensor:
    decay = min(0.998, (1 + int(count)) / (10 + int(count)))
    return kept * decay + new * (1 - decay)


def save(path: Path, net: TabNet, **extra: object) -> None:
    torch.save({"options": net.options, "weights": net.state_dict(), **extra}, path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    parser.add_argument("--prefixes", default="a")
    parser.add_argument("--steps", type=int, default=2000)
    parser.add_argument("--batch", type=int, default=8)
    parser.add_argument("--rate", type=float, default=2e-3)
    parser.add_argument("--emphasis", type=float, default=2)
    parser.add_argument("--every", type=int, default=500)
    parser.add_argument("--threads", type=int, default=3)
    parser.add_argument("--workers", type=int, default=1)
    parser.add_argument("--from", dest="start")
    parser.add_argument("--select", default="real")
    parser.add_argument("--size", default="{}")
    parser.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    o = parser.parse_args()
    torch.set_num_threads(o.threads)
    torch.manual_seed(0)
    device = torch.device(o.device)
    start = torch.load(o.start, map_location="cpu", weights_only=True) if o.start else None
    net = TabNet(**(start["options"] if start else json.loads(o.size)))
    if start:
        net.load_state_dict(start["weights"])
    net = net.to(device)
    average = torch.optim.swa_utils.AveragedModel(net, avg_fn=blend, use_buffers=True)
    optimiser = torch.optim.AdamW(net.parameters(), o.rate, weight_decay=0.02)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimiser, o.rate, total_steps=o.steps + 1, pct_start=0.1)
    print("parameters", sum(p.numel() for p in net.parameters()), flush=True)
    held = evalset.load()
    loader = DataLoader(Shards(tuple(o.prefixes.split(",")), o.batch, int(time.time())), batch_size=None, num_workers=o.workers, prefetch_factor=4)
    running, best, began = {}, 0.0, time.time()
    for step, batch in enumerate(loader, 1):
        net.train()
        batch = {key: value.to(device, non_blocking=True) for key, value in batch.items()}
        with torch.autocast(device.type, torch.bfloat16, enabled=device.type == "cuda"):
            out = net(batch["features"], batch["tuning"])
        parts = loss(tuple(v.float() for v in out), batch, o.emphasis)
        sum(parts.values()).backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
        optimiser.step()
        optimiser.zero_grad()
        schedule.step()
        average.update_parameters(net)
        for key, value in parts.items():
            running[key] = running.get(key, value.item()) * 0.98 + value.item() * 0.02
        if step % 50 == 0:
            print(step, round(time.time() - began), " ".join(f"{k} {v:.4f}" for k, v in running.items()), flush=True)
        if step % o.every == 0 or step == o.steps:
            clean = TabNet(**net.options)
            clean.load_state_dict({k: v.cpu() for k, v in average.module.state_dict().items()})
            threshold, table = sweep(held, [activations(clean, item) for item in held], o.select)
            reached = float(np.mean([row["tab"] for name, row in table.items() if name.startswith(o.select)]))
            print("EVAL", step, round(time.time() - began), threshold, show(table), flush=True)
            save(RUNS / f"{o.name}_last.pt", clean, threshold=threshold)
            if reached > best:
                best = reached
                save(RUNS / f"{o.name}.pt", clean, threshold=threshold)
        if step == o.steps:
            break
    print("DONE", best, flush=True)


if __name__ == "__main__":
    main()
