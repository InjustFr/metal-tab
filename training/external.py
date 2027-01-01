import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

import evalset
from evalset import WINDOW
from score import f1, pitch_keys, start_keys


def guessed(folder: Path, name: str) -> list[tuple[float, int]]:
    clip, _, start = name.partition("@")
    notes = [(a, pitch) for a, _, pitch in json.loads((folder / f"{clip}.json").read_text())]
    return [(a - int(start), pitch) for a, pitch in notes if 0 <= a - int(start) < WINDOW] if start else notes


if __name__ == "__main__":
    rows = defaultdict(list)
    for item in evalset.load(("real",)):
        notes = guessed(Path(sys.argv[1]), item["name"].split("__")[1])
        rows[item["group"]].append((f1(pitch_keys(item["notes"], item["tuning"]), notes), f1(start_keys(item["notes"]), [n[:1] for n in notes])))
    for group, values in sorted(rows.items()):
        print(group, "pitch {:.1f} start {:.1f}".format(*(100 * np.mean(values, 0))))
