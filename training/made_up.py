from collections.abc import Callable

import numpy as np

from pluck import OPEN

SCALES = ((0, 2, 3, 5, 7, 8, 10), (0, 1, 3, 5, 7, 8, 10), (0, 2, 3, 5, 7, 8, 11), (0, 3, 5, 6, 7, 10), (0, 2, 4, 5, 7, 9, 11))
Chord = list[tuple[int, int]]


def tuning(rng: np.random.Generator) -> list[int]:
    made = (OPEN[: rng.choice([6, 7, 8], p=[0.75, 0.17, 0.08])] + int(rng.integers(-5, 1))).tolist()
    if rng.random() < 0.4:
        made[-1] -= 2
    return made


def rhythm(rng: np.random.Generator) -> Callable[[list[int]], list[Chord]]:
    def build(opens: list[int]) -> list[Chord]:
        low, scale = len(opens), SCALES[rng.integers(len(SCALES))]
        dropped = opens[-1] + 7 == opens[-2]
        size = int(rng.choice([2, 3]))
        made: list[Chord] = []
        for _ in range(int(rng.integers(3, 9))):
            if rng.random() < 0.6:
                made += [[(low, 0)]] * int(rng.choice([1, 2, 3, 4, 6, 8]))
            string = low - int(rng.random() < 0.3)
            root = int(rng.choice(scale)) + 12 * int(rng.random() < 0.1)
            if rng.random() < 0.3:
                made += [[(string, root)]] * int(rng.choice([1, 2, 4]))
                continue
            reach = 0 if dropped and string == low else 2
            shape = [(string, root), (string - 1, root + reach), (string - 2, root + reach + 5 - opens[string - 3] + opens[string - 2])]
            made += [shape[:size]] * int(rng.choice([1, 1, 2, 4]))
        return made * int(rng.integers(1, 4))

    return build


def lead(rng: np.random.Generator) -> Callable[[list[int]], list[Chord]]:
    def build(opens: list[int]) -> list[Chord]:
        scale = SCALES[rng.integers(len(SCALES))]
        key, position = int(rng.integers(12)), int(rng.integers(0, 17))
        allowed = []
        for string in range(len(opens), 0, -1):
            frets = [f for f in range(position, position + int(rng.integers(4, 6))) if (opens[string - 1] + f - key) % 12 in scale]
            allowed += [(string, fret) for fret in frets]
        at, made = int(rng.integers(len(allowed))), []
        for _ in range(int(rng.integers(8, 40))):
            made += [[allowed[at]]] * (1 if rng.random() < 0.9 else 4)
            at = int(np.clip(at + rng.choice([-3, -2, -1, -1, 1, 1, 2, 3]), 0, len(allowed) - 1))
        return made

    return build


def run(rng: np.random.Generator) -> Callable[[list[int]], list[Chord]]:
    def build(opens: list[int]) -> list[Chord]:
        scale, key = SCALES[rng.integers(len(SCALES))], int(rng.integers(12))
        each, lowest = int(rng.choice([2, 3, 3, 4])), int(rng.integers(0, 15))
        strings = range(int(rng.integers(3, len(opens) + 1)), int(rng.integers(0, 2)), -1)
        path: Chord = []
        reached = opens[strings[0] - 1] + lowest - 1
        for string in strings:
            pitches = [p for p in range(reached + 1, reached + 24) if (p - key) % 12 in scale][:each]
            path += [(string, pitch - opens[string - 1]) for pitch in pitches]
            reached = pitches[-1]
        group = int(rng.choice([1, 1, 3, 4]))
        order = [note for i in range(len(path) - group + 1) for note in path[i : i + group]] if group > 1 else path
        way = order if rng.random() < 0.5 else order[::-1]
        return [[note] for note in (way + way[::-1] if rng.random() < 0.5 else way)]

    return build


def sequence(rng: np.random.Generator, length: int) -> tuple[np.ndarray, list[int]]:
    opens, notes, now = tuning(rng), [], 0.0
    metal = rng.random() < 0.7
    while len(notes) < length:
        step = rng.uniform(0.07, 0.3)
        style = rhythm if rng.random() < (0.8 if metal else 0.2) else (lead, run)[rng.integers(2)]
        for chord in style(rng)(opens):
            wait = step * rng.choice([1, 1, 1, 2, 4])
            notes += [[now + rng.uniform(0, 0.01), now + wait, string, fret, 0, 0] for string, fret in chord if 1 <= string and 0 <= fret <= 24]
            now += wait
    return np.array(notes[:length]), opens
