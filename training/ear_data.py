import argparse
import time
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import soxr

import amp
import clips
from ear import LONGEST, RATE, heard, image
from evalset import padded
from pluck import Guitar

EARS = Path("/home/user/data/ears")
LEAD = 0.25
MADE = 200


def chord(guitar: Guitar, rng: np.random.Generator) -> list[tuple[int, int]]:
    strings, position = len(guitar.tuning), int(rng.integers(0, 20))
    size = int(rng.choice([1, 2, 3, 4, 5, 6], p=[0.45, 0.22, 0.15, 0.08, 0.05, 0.05]))
    low = int(rng.integers(size, strings + 1))
    if size in (2, 3) and rng.random() < 0.5:
        shape = [(low, position), (low - 1, position + 2), (low - 2, position + 2)][:size]
        return [(string, fret) for string, fret in shape if string >= 1]
    return [(low - i, 0 if rng.random() < 0.15 else position + int(rng.integers(0, 5))) for i in range(size)]


def phrase(guitar: Guitar, rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    step = rng.uniform(0.09, 0.5)
    total = LEAD + LONGEST + 0.15
    sound, notes = np.zeros(int(total * amp.RATE) + 1, np.float32), []
    ringing = chord(guitar, rng) if rng.random() < 0.6 else []
    played = chord(guitar, rng)
    for group, begin, end in ((ringing, 0.0, LEAD + (rng.uniform(0, step) if rng.random() < 0.3 else 0.01)), (played, LEAD, LEAD + step)):
        muted = rng.random() < 0.35
        for string, fret in group:
            until = LEAD if group is ringing and string in [s for s, _ in played] else min(end, total)
            start = begin + rng.uniform(0, 0.012)
            first = int(start * amp.RATE)
            part = guitar.pluck(string, fret, until - start, muted) * rng.uniform(0.5, 1.2)
            part[-200:] *= np.linspace(1, 0, 200)
            sound[first : first + len(part)] += part[: len(sound) - first]
            notes.append([start, until, string, fret, muted, 0])
    return sound, np.array(notes), np.arange(len(notes)) >= len(ringing)


def examples(sound: np.ndarray, notes: np.ndarray, wanted: np.ndarray, tuning: list[int], rng: np.random.Generator) -> list[tuple]:
    samples = soxr.resample(sound.astype(np.float32), amp.RATE, RATE)
    pitches = np.array(tuning)[notes[:, 2].astype(int) - 1] + notes[:, 3].astype(int)
    made = []
    for index in np.flatnonzero(wanted):
        length, others = heard(notes, pitches, index)
        others = [other for other in others if rng.random() > 0.07]
        start = max(0, notes[index, 0] + rng.normal(0, 0.007))
        made.append((image(samples, start, length, pitches[index], others), pitches[index], padded(tuning), int(notes[index, 2]) - 1))
    return made


def synthetic(rng: np.random.Generator) -> list[tuple]:
    made = []
    while len(made) < MADE:
        guitar = Guitar(rng)
        for _ in range(12):
            sound, notes, wanted = phrase(guitar, rng)
            if rng.random() < 0.8:
                sound = amp.double_track(sound + 1e-9, rng)
            made += examples(sound, notes, wanted, guitar.tuning, rng)
    return made


def real(rng: np.random.Generator, pool: list[dict]) -> list[tuple]:
    made: list[tuple] = []
    while len(made) < MADE:
        clip = pool[rng.integers(len(pool))]
        notes = np.array(clip["notes"])[:, :6]
        begin = rng.uniform(0, max(0.1, notes[-1, 0] - 6))
        audio = np.load(clips.CLIPS / f"{clip['name']}.npy", mmap_mode="r")[int(begin * amp.RATE) : int((begin + 7) * amp.RATE)].astype(np.float32)
        notes = notes - [begin, begin, 0, 0, 0, 0]
        inside = notes[(notes[:, 1] > 0) & (notes[:, 0] < 6.5)]
        wanted = (inside[:, 0] > 0.05) & (inside[:, 0] < 6)
        if not wanted.any() or np.abs(audio).max() < 1e-3:
            continue
        if clip["kind"] == "di" and rng.random() < 0.8:
            audio = amp.double_track(audio, rng)
        made += examples(audio, inside, wanted, clip["tuning"], rng)[:40]
    return made


def write(job: tuple[int, str]) -> None:
    seed, kind = job
    rng = np.random.default_rng((seed, kind == "real"))
    pool = [c for c in clips.load() if clips.split(c["player"], c["piece"]) == "train" and c["notes"]]
    rows = synthetic(rng) if kind == "synthetic" else real(rng, pool)
    images, pitches, tunings, strings = zip(*rows, strict=True)
    np.savez(EARS / f"{kind}{seed:05d}.npz", image=np.stack(images), pitch=pitches, tuning=tunings, string=strings)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("kind", choices=("synthetic", "real"))
    parser.add_argument("--first", type=int, default=0)
    parser.add_argument("--count", type=int, default=100)
    parser.add_argument("--workers", type=int, default=2)
    o = parser.parse_args()
    EARS.mkdir(exist_ok=True)
    began = time.time()
    with Pool(o.workers) as workers:
        for done, _ in enumerate(workers.imap_unordered(write, [(i, o.kind) for i in range(o.first, o.first + o.count)]), 1):
            print(done, round(time.time() - began), flush=True)
