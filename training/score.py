from collections import defaultdict
from collections.abc import Iterable, Sequence

TOLERANCE = 0.05


def matches(truth: Iterable[tuple], guess: Iterable[tuple]) -> int:
    groups: dict = defaultdict(lambda: ([], []))
    for side, notes in enumerate((truth, guess)):
        for start, *key in notes:
            groups[tuple(key)][side].append(start)
    hits = 0
    for true_starts, guessed in groups.values():
        true_starts.sort()
        guessed.sort()
        i = j = 0
        while i < len(true_starts) and j < len(guessed):
            gap = guessed[j] - true_starts[i]
            if abs(gap) <= TOLERANCE + 1e-9:
                hits, i, j = hits + 1, i + 1, j + 1
            elif gap > 0:
                i += 1
            else:
                j += 1
    return hits


def f1(truth: Sequence[tuple], guess: Sequence[tuple]) -> float:
    total = len(truth) + len(guess)
    return 2 * matches(truth, guess) / total if total else 1.0


def tab_keys(notes: Iterable[Sequence[float]]) -> list[tuple]:
    return [(float(n[0]), int(n[2]), int(n[3])) for n in notes]


def pitch_keys(notes: Iterable[Sequence[float]], tuning: Sequence[int]) -> list[tuple]:
    return [(float(n[0]), int(tuning[int(n[2]) - 1] + n[3])) for n in notes]


def start_keys(notes: Iterable[Sequence[float]]) -> list[tuple]:
    return [(float(n[0]),) for n in notes]
