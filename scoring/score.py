import argparse
import json
from collections import defaultdict
from collections.abc import Callable, Hashable, Iterable
from dataclasses import asdict, dataclass
from pathlib import Path

import numpy as np

from tab import Note, Tab, read_tab

START_TOLERANCE = 0.05
ROUNDING_SLACK = 1e-9


@dataclass(frozen=True)
class RecordingScore:
    precision: float
    recall: float
    f1: float
    pitch_f1: float
    start_f1: float
    tuning_right: float


def count_start_matches(truth: list[float], predicted: list[float]) -> int:
    truth, predicted = sorted(truth), sorted(predicted)
    matches = i = j = 0
    while i < len(truth) and j < len(predicted):
        gap = predicted[j] - truth[i]
        if abs(gap) <= START_TOLERANCE + ROUNDING_SLACK:
            matches, i, j = matches + 1, i + 1, j + 1
        elif gap < 0:
            j += 1
        else:
            i += 1
    return matches


def starts_by(notes: Iterable[Note], key: Callable[[Note], Hashable]) -> dict[Hashable, list[float]]:
    starts = defaultdict(list)
    for note in notes:
        starts[key(note)].append(note.start)
    return starts


def count_matches(truth: dict[Hashable, list[float]], predicted: dict[Hashable, list[float]]) -> int:
    return sum(count_start_matches(starts, predicted.get(key, [])) for key, starts in truth.items())


def f1_score(matches: int, truth_count: int, predicted_count: int) -> float:
    total = truth_count + predicted_count
    return 2 * matches / total if total else 1.0


def ratio(matches: int, count: int, other_count: int) -> float:
    if count:
        return matches / count
    return 0.0 if other_count else 1.0


def position(note: Note) -> tuple[int, int]:
    return note.string, note.fret


def score_recording(truth: Tab, predicted: Tab | None) -> RecordingScore:
    if predicted is None:
        return RecordingScore(0.0, 0.0, 0.0, 0.0, 0.0, 0.0)
    truth_count, predicted_count = len(truth.notes), len(predicted.notes)
    matches = count_matches(starts_by(truth.notes, position), starts_by(predicted.notes, position))
    pitch_matches = count_matches(starts_by(truth.notes, truth.pitch), starts_by(predicted.notes, predicted.pitch))
    start_matches = count_start_matches([note.start for note in truth.notes], [note.start for note in predicted.notes])
    return RecordingScore(
        precision=ratio(matches, predicted_count, truth_count),
        recall=ratio(matches, truth_count, predicted_count),
        f1=f1_score(matches, truth_count, predicted_count),
        pitch_f1=f1_score(pitch_matches, truth_count, predicted_count),
        start_f1=f1_score(start_matches, truth_count, predicted_count),
        tuning_right=float(truth.tuning == predicted.tuning),
    )


def mean_score(scores: Iterable[RecordingScore]) -> RecordingScore:
    return RecordingScore(*np.mean([list(asdict(score).values()) for score in scores], axis=0).tolist())


def score_folders(truth_folder: Path, predicted_folder: Path) -> dict[str, RecordingScore]:
    truth_paths = sorted(truth_folder.rglob("*.json"))
    if not truth_paths:
        raise FileNotFoundError(f"no truth tabs in {truth_folder}")
    scores = {}
    for truth_path in truth_paths:
        name = truth_path.relative_to(truth_folder)
        predicted_path = predicted_folder / name
        predicted = read_tab(predicted_path) if predicted_path.exists() else None
        scores[str(name)] = score_recording(read_tab(truth_path), predicted)
    return scores


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("truth", type=Path)
    parser.add_argument("predicted", type=Path)
    arguments = parser.parse_args()
    scores = score_folders(arguments.truth, arguments.predicted)
    print(json.dumps({
        "recordings": {name: asdict(score) for name, score in scores.items()},
        "mean": asdict(mean_score(scores.values())),
    }, indent=2))


if __name__ == "__main__":
    main()
