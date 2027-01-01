import argparse
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch
from torch import Tensor, nn
from torch.nn import functional as F

import made_up as inventions
from ear import STRINGS
from evalset import padded
from evaluate import playing

HANDS = Path("/home/user/data/hands")
RUNS = Path("/home/user/runs")
LENGTH = 128
FLOOR = 0.02
REHEARSED = ("BN2-", "Funk1-", "Jazz2-", "Rock1-", "SS2-")


class HandNet(nn.Module):
    def __init__(self, width: int = 96) -> None:
        super().__init__()
        self.options = {"width": width}
        self.enter = nn.Sequential(nn.Linear(3 * STRINGS + 3, width), nn.GELU())
        self.memory = nn.GRU(width, width, 2, batch_first=True, bidirectional=True, dropout=0.2)
        self.leave = nn.Linear(2 * width, STRINGS)

    def forward(self, chances: Tensor, pitch: Tensor, times: Tensor, tuning: Tensor) -> Tensor:
        fret = pitch[..., None] - tuning
        able = (tuning > 0) & (fret >= 0) & (fret <= 24)
        heard = torch.log(chances + FLOOR)
        start, end = times[..., 0], times[..., 1]
        before = F.pad(start[:, 1:] - start[:, :-1], (1, 0))
        after = F.pad(start[:, 1:] - start[:, :-1], (0, 1))
        gaps = torch.stack([before, after, end - start], 2).clamp(0, 2)
        x = self.enter(torch.cat([heard * able, fret / 12 * able, able.float(), gaps], 2))
        return (self.leave(self.memory(x)[0]) + heard).masked_fill(~able, -1e4)


def ordered(notes: np.ndarray, pitches: np.ndarray) -> np.ndarray:
    return np.lexsort((pitches, np.round(notes[:, 0] / 0.04)))


def sounds(rng: np.random.Generator, notes: np.ndarray, opens: np.ndarray) -> np.ndarray:
    strings = notes[:, 2].astype(int) - 1
    frets = opens[strings][:, None] + notes[:, 3].astype(int)[:, None] - opens
    able = (opens > 0) & (frets >= 0) & (frets <= 24)
    bias = rng.normal(0, rng.uniform(0, 1), STRINGS)
    logits = rng.uniform(0, 4) * (np.arange(STRINGS) == strings[:, None]) + bias + rng.normal(0, rng.uniform(0.5, 1.5), able.shape)
    weights = np.exp(logits) * able
    return weights / weights.sum(1, keepdims=True)


def load(split: str) -> list[dict]:
    found = []
    for path in sorted(HANDS.glob("*.npz")):
        kept = np.load(path)
        if str(kept["split"]) == split:
            found.append({**{key: kept[key] for key in kept.files}, "name": path.stem})
    return found


def window(rng: np.random.Generator, pool: list[dict], made_up: float) -> tuple[np.ndarray, ...]:
    if rng.random() < made_up:
        notes, opens = inventions.sequence(rng, LENGTH)
        opens = np.array(padded(opens))
        chances = sounds(rng, notes, opens)
    else:
        clip = pool[rng.integers(len(pool))]
        opens = np.array(clip["tuning"])
        first = int(rng.integers(0, max(1, len(clip["notes"]) - LENGTH)))
        notes = clip["notes"][first : first + LENGTH].copy()
        chances = clip["chances"][rng.integers(len(clip["chances"])), first : first + LENGTH] if rng.random() < 0.75 else sounds(rng, notes, opens)
        low, high = notes[:, 3].min(), notes[:, 3].max()
        if low > 0 and rng.random() < 0.5:
            notes[:, 3] += rng.integers(1 - low, max(2 - low, 23 - high))
    keep = rng.random(len(notes)) > rng.choice([0, 0.05, 0.15])
    notes, chances = notes[keep], chances[keep]
    strings = notes[:, 2].astype(int) - 1
    pitches = opens[strings] + notes[:, 3].astype(int)
    order = ordered(notes, pitches)
    rest = LENGTH - len(order)
    fill = lambda values, value: np.pad(values[order], [(0, rest)] + [(0, 0)] * (values.ndim - 1), constant_values=value)
    return fill(chances, 0).astype(np.float32), fill(pitches, 0), fill(notes[:, :2] - notes[:, 0].min(initial=0), 0).astype(np.float32), np.tile(opens, (LENGTH, 1)), fill(strings, -1)


def batch(rng: np.random.Generator, pool: list[dict], size: int, made_up: float) -> list[Tensor]:
    return [torch.from_numpy(np.stack(part)) for part in zip(*[window(rng, pool, made_up) for _ in range(size)], strict=True)]


def choose(net: HandNet, chances: np.ndarray, pitches: np.ndarray, notes: np.ndarray, tuning: np.ndarray) -> np.ndarray:
    order = ordered(notes, pitches)
    inputs = (chances[order].astype(np.float32), pitches[order], notes[order, :2].astype(np.float32), np.tile(tuning, (len(order), 1)))
    with torch.no_grad():
        made = net(*[torch.from_numpy(np.ascontiguousarray(value))[None] for value in inputs])[0].softmax(1).numpy()
    back = np.empty_like(made)
    back[order] = made
    return back


def rehearsal(name: str) -> bool | None:
    player, piece = "-04_" in name, any(f"_{kept}" in name for kept in REHEARSED)
    return True if "-P1_" in name or (player and piece) else None if player or piece else False


def report(net: HandNet, held: list[dict]) -> None:
    table = defaultdict(list)
    for clip in held:
        notes, opens = clip["notes"], clip["tuning"]
        strings = notes[:, 2].astype(int) - 1
        pitches = opens[strings] + notes[:, 3].astype(int)
        for tone, chances in enumerate(clip["chances"]):
            group = ("reamped " if tone else "") + f"{clip['source']}-{clip['kind']}-{playing(clip['name'])}"
            table[group].append(((chances.argmax(1) == strings).mean(), (choose(net, chances, pitches, notes, opens).argmax(1) == strings).mean()))
    for group, rows in sorted(table.items()):
        alone, both = 100 * np.mean(rows, 0)
        print(f"{group} ear {alone:.0f} ear+hand {both:.0f}", flush=True)


def load_hand(path: str) -> HandNet:
    kept = torch.load(path, map_location="cpu", weights_only=True)
    net = HandNet(**kept["options"])
    net.load_state_dict(kept["weights"])
    return net.eval()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    parser.add_argument("--steps", type=int, default=3000)
    parser.add_argument("--width", type=int, default=96)
    parser.add_argument("--made-up", type=float, default=0.5)
    parser.add_argument("--rehearse", action="store_true")
    parser.add_argument("--threads", type=int, default=3)
    o = parser.parse_args()
    torch.set_num_threads(o.threads)
    torch.manual_seed(0)
    known, rng, net = load("train"), np.random.default_rng(0), HandNet(o.width)
    pool = [clip for clip in known if not o.rehearse or rehearsal(clip["name"]) is False]
    print("clips", len(pool), "parameters", sum(p.numel() for p in net.parameters()), flush=True)
    optimiser = torch.optim.AdamW(net.parameters(), 2e-3, weight_decay=0.05)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimiser, 2e-3, total_steps=o.steps)
    began, running = time.time(), 1.0
    for step in range(1, o.steps + 1):
        *inputs, strings = batch(rng, pool, 16, o.made_up)
        loss = F.cross_entropy(net(*inputs).flatten(0, 1), strings.flatten(), ignore_index=-1)
        optimiser.zero_grad()
        loss.backward()
        nn.utils.clip_grad_norm_(net.parameters(), 1)
        optimiser.step()
        schedule.step()
        running = running * 0.99 + loss.item() * 0.01
        if step % 250 == 0:
            print(step, round(time.time() - began), f"loss {running:.3f}", flush=True)
    torch.save({"options": net.options, "weights": net.state_dict()}, RUNS / f"{o.name}.pt")
    report(net.eval(), [clip for clip in known if rehearsal(clip["name"])] if o.rehearse else load("val"))
