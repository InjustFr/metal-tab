import argparse
import json
import time
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import soxr

import amp
import clips
from backing import BACKING, bass
from features import HOP, RATE, features
from riffs import Instrument, perform

SHARDS = Path("/home/user/data/shards")
FRAMES = 768
SIZE = 32
SILENT = 0.04


def retune(notes: np.ndarray, tuning: list[int], rng: np.random.Generator) -> tuple[np.ndarray, list[int]]:
    tuning = list(tuning)
    notes = notes.copy()
    for string in range(len(tuning)):
        drop = 2 if string == len(tuning) - 1 and rng.random() < 0.3 else int(rng.choice([0, 1, 2], p=[0.94, 0.03, 0.03]))
        mine = notes[:, 2] == string + 1
        if drop and (not mine.any() or notes[mine, 3].max() + drop <= 24):
            tuning[string] -= drop
            notes[mine, 3] += drop
    return notes, tuning


def crop(clip: dict, rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray, list[int], int]:
    semitones = int(rng.choice(np.arange(-7, 3))) if rng.random() < 0.85 else 0
    ratio = 2 ** ((semitones + rng.normal(0, 0.1)) / 12)
    length = FRAMES * HOP / RATE
    audio = np.load(clips.CLIPS / f"{clip['name']}.npy", mmap_mode="r")
    start = rng.uniform(0, max(0.01, len(audio) / amp.RATE - length * ratio))
    first = int(start * amp.RATE)
    piece = np.asarray(audio[first : first + int(length * ratio * amp.RATE) + 64], np.float32)
    piece = soxr.resample(piece, amp.RATE * ratio, amp.RATE)
    wanted = int(length * amp.RATE)
    piece = np.pad(piece, (0, max(0, wanted - len(piece))))[:wanted]
    notes = np.array(clip["notes"], np.float64).reshape(-1, 6)
    notes[:, :2] = (notes[:, :2] - start) / ratio
    notes = notes[(notes[:, 1] > 0.02) & (notes[:, 0] < length)]
    return piece, notes, [pitch + semitones for pitch in clip["tuning"]], semitones


def colour(x: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    for _ in range(3):
        x = amp.peak(x, 2 ** rng.uniform(6.5, 12.5), rng.uniform(-7, 7), rng.uniform(0.4, 1.2))
    return amp.room(x, rng) if rng.random() < 0.2 else x


def level(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(np.square(x))) + 1e-9)


def add_backing(x: np.ndarray, rng: np.random.Generator, tracks: list[Path], notes: np.ndarray, tuning: list[int]) -> np.ndarray:
    if rng.random() < 0.75:
        low = bass(notes, tuning, len(x), rng)
        x = x + low * level(x) / max(level(low), 1e-3) * amp.decibels(rng.uniform(-14, 2))
    for track in rng.choice(tracks, size=rng.integers(1, 3)):
        other = np.load(track, mmap_mode="r")
        first = rng.integers(0, max(1, len(other) - len(x)))
        part = np.asarray(other[first : first + len(x)], np.float32)
        part = np.pad(part, (0, len(x) - len(part)))
        if level(part) > 1e-4:
            x = x + part * level(x) / level(part) * amp.decibels(rng.uniform(-18, 3))
    return x


def silence(rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray, list[int]]:
    length = int(FRAMES * HOP / RATE * amp.RATE)
    hush = rng.normal(0, 1, length) * amp.decibels(rng.uniform(-70, -40))
    hush = hush + amp.decibels(rng.uniform(-70, -40)) * np.sin(2 * np.pi * rng.choice([50, 60, 100, 120]) * np.arange(length) / amp.RATE)
    return hush.astype(np.float32), np.zeros((0, 6)), list(clips.STANDARD)


def segment(clip: dict, rng: np.random.Generator, tracks: list[Path], instrument: Instrument | None) -> tuple[np.ndarray, dict]:
    if rng.random() < SILENT:
        audio, notes, tuning = silence(rng)
        clip = {"source": "silence", "kind": "di"}
    elif instrument:
        audio, notes, tuning = perform(instrument, FRAMES * HOP / RATE, rng)
        clip = {"source": "riff", "kind": "di"}
    else:
        audio, notes, tuning, _ = crop(clip, rng)
        notes, tuning = retune(notes, tuning, rng)
    if clip["kind"] == "di" and rng.random() < 0.88:
        audio = amp.double_track(audio, rng)
    else:
        audio = colour(audio, rng)
    if tracks and rng.random() < 0.4:
        audio = add_backing(audio, rng, tracks, notes, tuning)
    values = features(soxr.resample(audio, amp.RATE, RATE))[:, :FRAMES]
    values = np.clip(values + rng.uniform(-0.06, 0.04), 0, 1)
    return (values * 255 + 0.5).astype(np.uint8), {"notes": np.round(notes, 4).tolist(), "tuning": tuning, "source": clip["source"], "kind": clip["kind"]}


def write(job: tuple[int, str, float]) -> None:
    seed, prefix, riffs = job
    rng = np.random.default_rng(seed)
    pool = [c for c in clips.load() if clips.split(c["player"], c["piece"]) == "train" and c["notes"]]
    weights = np.array([c.get("weight", 1.0) * c["notes"][-1][1] for c in pool])
    tracks = sorted(BACKING.glob("*.npy"))
    chosen = rng.choice(len(pool), size=SIZE, p=weights / weights.sum())
    instrument = Instrument() if riffs else None
    made = [segment(pool[i], rng, tracks, instrument if rng.random() < riffs else None) for i in chosen]
    path = SHARDS / f"{prefix}{seed:06d}"
    np.save(f"{path}.tmp.npy", np.stack([m[0] for m in made]))
    Path(f"{path}.json").write_text(json.dumps([m[1] for m in made]))
    Path(f"{path}.tmp.npy").rename(f"{path}.npy")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--first", type=int, default=0)
    parser.add_argument("--count", type=int, default=100)
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--prefix", default="a")
    parser.add_argument("--riffs", type=float, default=0.5)
    options = parser.parse_args()
    SHARDS.mkdir(parents=True, exist_ok=True)
    began = time.time()
    with Pool(options.workers) as workers:
        for done, _ in enumerate(workers.imap_unordered(write, [(i, options.prefix, options.riffs) for i in range(options.first, options.first + options.count)]), 1):
            print(done, round(time.time() - began), flush=True)
