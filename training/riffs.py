import json
from collections import defaultdict

import numpy as np

from amp import RATE, decibels, low_pass, peak
from clips import DATA, STANDARD
from pluck import Guitar

SCALES = ((0, 1, 3, 5, 7, 8, 10), (0, 2, 3, 5, 7, 8, 10), (0, 2, 3, 5, 7, 8, 11), (0, 3, 5, 6, 7, 10), (0, 3, 5, 7, 10), tuple(range(12)))
GRIPS = ((0, 2, 2), (0, 2, 2), (0, 2), (0, 2), (0, 0, 0), (2, 0), (0, -1), (0, 1), (0, 2, 1), (0, 2, 0), (0, None, 2), (0, 3))
TAIL = 3
PLUCKED = 0.5


class Instrument:
    def __init__(self) -> None:
        self.sound = np.load(DATA / "library.npy", mmap_mode="r")
        self.notes: dict = defaultdict(lambda: defaultdict(list))
        for note in json.loads((DATA / "library.json").read_text()):
            self.notes[note["guitar"]][note["string"], note["fret"], note["muted"]].append((note["at"], note["length"]))

    def take(self, guitar: str, string: int, fret: int, muted: bool, seconds: float, rng: np.random.Generator) -> tuple[np.ndarray, int] | None:
        for moved in (0, -1, 1, -2, 2, -3, 3, -4, 4):
            found = self.notes[guitar].get((string, fret + moved, muted))
            if found:
                enough = [n for n in found if n[1] >= seconds * RATE] or [max(found, key=lambda n: n[1])]
                at, length = enough[rng.integers(len(enough))]
                return np.asarray(self.sound[at : at + length], np.float32) / 32768, -moved
        return None


def tuned(rng: np.random.Generator) -> tuple[list[int], list[int], list[int]]:
    strings = int(rng.choice([6, 7, 8], p=[0.72, 0.18, 0.1]))
    sources = [1, 2, 3, 4, 5, 6, 6, 6][:strings]
    base = [*STANDARD, 35, 30][:strings]
    offsets = [p - STANDARD[s - 1] for p, s in zip(base, sources, strict=True)]
    if rng.random() < 0.45:
        offsets[-1] -= 2
    whole = int(rng.choice([0, -1, -2, -3, -4, -5, -6, -7], p=[0.34, 0.16, 0.14, 0.08, 0.1, 0.1, 0.04, 0.04])) if strings == 6 else int(rng.choice([0, -1, -2], p=[0.7, 0.2, 0.1]))
    offsets = [o + whole for o in offsets]
    return sources, offsets, [STANDARD[s - 1] + o for s, o in zip(sources, offsets, strict=True)]


def grip(root: int, fret: int, rng: np.random.Generator) -> list[tuple[int, int]]:
    shape = GRIPS[rng.integers(len(GRIPS))]
    return [(root - i, fret + step) for i, step in enumerate(shape) if step is not None and root - i >= 1 and 0 <= fret + step <= 24]


def compose(tuning: list[int], length: float, rng: np.random.Generator) -> list[list[float]]:
    strings, notes, clock = len(tuning), [], rng.uniform(0, 0.3)
    beat = 60 / rng.uniform(75, 230)
    scale, tonic = SCALES[rng.integers(len(SCALES))], tuning[-1] + int(rng.choice([0, 0, 0, 2, 5, 7]))

    def frets(string: int, low: int, high: int) -> list[int]:
        return [f for f in range(max(0, low), min(24, high) + 1) if (tuning[string - 1] + f - tonic) % 12 in scale] or [max(0, low)]

    while clock < length:
        kind = rng.choice(["chug", "tremolo", "chords", "run", "ring", "octaves", "scatter", "rest"], p=[0.23, 0.13, 0.18, 0.16, 0.1, 0.05, 0.09, 0.06])
        grid = beat / rng.choice([1, 2, 3, 4], p=[0.05, 0.35, 0.2, 0.4])
        steps = int(rng.integers(4, 17))
        root = strings - int(rng.choice([0, 1, 2], p=[0.65, 0.27, 0.08]))
        place = int(rng.integers(0, 15))
        if kind == "chug":
            pedal = [(root, 0 if rng.random() < 0.7 else place)] if rng.random() < 0.7 else grip(root, 0, rng)
            for i in range(steps):
                if rng.random() < 0.12:
                    continue
                accent = rng.random() < 0.25
                played = grip(root, int(rng.choice(frets(root, 0, 12))), rng) if accent else pedal
                notes += [[clock + i * grid, grid * (0.95 if accent else rng.uniform(0.5, 0.95)), s, f, float(not accent), 0] for s, f in played]
        elif kind == "tremolo":
            string = int(rng.integers(1, strings + 1))
            hold = int(rng.choice([2, 4, 8]))
            for i in range(steps):
                if i % hold == 0:
                    fret = int(rng.choice(frets(string, place, place + 6)))
                    played = [(string, fret)] if rng.random() < 0.7 else grip(string, fret, rng)
                notes += [[clock + i * grid, grid * 0.98, s, f, 0, 0] for s, f in played]
        elif kind == "chords":
            i = 0
            while i < steps:
                held = int(rng.choice([1, 2, 4, 8], p=[0.35, 0.3, 0.2, 0.15]))
                notes += [[clock + i * grid, held * grid * rng.choice([0.5, 0.97]), s, f, 0, 0] for s, f in grip(root, int(rng.choice(frets(root, 0, 14))), rng)]
                i += held
        elif kind == "run":
            string = int(rng.integers(1, strings + 1))
            for i in range(steps):
                string = int(np.clip(string + rng.choice([-1, 0, 1], p=[0.2, 0.6, 0.2]), 1, strings))
                fret = int(rng.choice(frets(string, place, place + 4)))
                rise = float(rng.choice([0.5, 1, 2])) if grid > 0.2 and fret > 4 and rng.random() < 0.25 else 0
                notes.append([clock + i * grid, grid * 0.98, string, fret, float(rng.random() < 0.15), rise])
        elif kind == "ring":
            shape = [(s, int(rng.choice([0, *frets(s, place, place + 4)]))) for s in range(1, strings + 1)]
            order = rng.permutation(len(shape))[: rng.integers(3, 7)]
            for i in range(steps):
                s, f = shape[order[i % len(order)]]
                notes.append([clock + i * grid, grid * len(order) * 0.98, s, f, 0, 0])
        elif kind == "octaves":
            string = int(rng.integers(3, strings + 1))
            for i in range(0, steps, 2):
                fret = int(rng.choice(frets(string, 0, 15)))
                upper = tuning[string - 1] + fret + 12 - tuning[string - 3]
                notes += [[clock + i * grid, grid * 1.9, s, f, 0, 0] for s, f in ((string, fret), (string - 2, upper)) if 0 <= f <= 24]
        elif kind == "scatter":
            for i in range(steps):
                notes.append([clock + i * grid, grid * rng.uniform(0.6, 3), int(rng.integers(1, strings + 1)), int(rng.integers(0, 23)), float(rng.random() < 0.2), 0])
        clock += steps * grid
    return sorted(n for n in notes if n[0] < length)


def bent(seconds: float, semitones: float, rise: float, rng: np.random.Generator) -> np.ndarray:
    moment = np.arange(int(seconds * RATE)) / RATE
    curve = np.full(len(moment), semitones, np.float64)
    if rise:
        first, last = np.sort(rng.uniform(0.02, max(0.05, seconds * 0.8), 2))
        curve += rise * np.clip((moment - first) / max(last - first, 0.03), 0, 1)
    elif seconds > 0.4 and rng.random() < 0.3:
        curve += rng.uniform(0.05, 0.4) * np.sin(2 * np.pi * rng.uniform(4, 7) * moment) * np.clip(moment * 3, 0, 1)
    return np.cumsum(2 ** (curve / 12)) - 1


def perform(instrument: Instrument, length: float, rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray, list[int]]:
    sources, offsets, tuning = tuned(rng)
    plucked = Guitar(rng, tuning) if rng.random() < PLUCKED else None
    guitar = rng.choice(list(instrument.notes), p=None if rng.random() < 0.5 else [0.6 if g == "P1" else 0.4 / (len(instrument.notes) - 1) for g in instrument.notes])
    notes = compose(tuning, length, rng)
    out = np.zeros(int((length + TAIL) * RATE) + 1, np.float32)
    swing, strum = rng.uniform(0.001, 0.01), rng.uniform(0, 0.012)
    following: dict[int, float] = {}
    kept = []
    for start, lasting, string, fret, muted, rise in reversed(notes):
        start = max(0.0, start + rng.normal(0, swing) + strum * (len(tuning) - string) / 3)
        lasting = min(lasting, following.get(string, np.inf) - start - 0.004, length + TAIL - start)
        if lasting < 0.03:
            continue
        if plucked:
            sound, real = plucked.pluck(string, fret, lasting * 1.3 + 0.01, bool(muted)) * 0.3, True
            where = bent(lasting, 0, rise, rng)
        else:
            real = bool(muted) and guitar == "P1" and rng.random() < 0.5
            found = instrument.take(guitar, sources[string - 1], fret, real, lasting, rng)
            if found is None:
                continue
            sound, moved = found
            where = bent(lasting, offsets[string - 1] + moved, rise, rng)
        where = where[where < len(sound) - 1]
        piece = np.interp(where, np.arange(len(sound)), sound)
        if len(piece) < 0.03 * RATE:
            continue
        if muted and not real:
            piece = low_pass(piece, rng.uniform(500, 3000)) * np.exp(-np.arange(len(piece)) / RATE / rng.uniform(0.03, 0.15))
        fade = min(len(piece) // 2, int(rng.uniform(0.003, 0.012) * RATE))
        piece[-fade:] *= np.linspace(1, 0, fade)
        piece[:88] *= np.linspace(0, 1, 88)
        first = int(start * RATE)
        out[first : first + len(piece)] += piece * decibels(rng.normal(0, 2.5))
        following[string] = start
        kept.append([start + 0.004, start + len(piece) / RATE, string, fret, muted, rise])
    out = out[: int(length * RATE)]
    for _ in range(2):
        out = peak(out, 2 ** rng.uniform(7, 12), rng.uniform(-6, 6), 0.6)
    return out, np.array(sorted(kept)).reshape(-1, 6), tuning
