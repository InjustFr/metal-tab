import json
import math
from dataclasses import dataclass
from pathlib import Path

STRING_COUNTS = range(6, 9)
HIGHEST_FRET = 24


class InvalidTab(ValueError):
    pass


@dataclass(frozen=True)
class Note:
    start: float
    string: int
    fret: int


@dataclass(frozen=True)
class Tab:
    tuning: tuple[int, ...]
    notes: tuple[Note, ...]

    def pitch(self, note: Note) -> int:
        return self.tuning[note.string - 1] + note.fret


def is_integer(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def parse_note(raw: dict, string_count: int) -> Note:
    start, string, fret = raw["start"], raw["string"], raw["fret"]
    if not is_integer(string) or not 1 <= string <= string_count:
        raise InvalidTab(f"string out of range: {string!r}")
    if not is_integer(fret) or not 0 <= fret <= HIGHEST_FRET:
        raise InvalidTab(f"fret out of range: {fret!r}")
    if isinstance(start, bool) or not isinstance(start, (int, float)) or not math.isfinite(start):
        raise InvalidTab(f"start is not a finite number: {start!r}")
    return Note(float(start), string, fret)


def parse_tab(raw: dict) -> Tab:
    try:
        tuning = raw["tuning"]
        if len(tuning) not in STRING_COUNTS or not all(map(is_integer, tuning)):
            raise InvalidTab(f"tuning is not 6 to 8 MIDI numbers: {tuning!r}")
        return Tab(tuple(tuning), tuple(parse_note(note, len(tuning)) for note in raw["notes"]))
    except (KeyError, TypeError) as error:
        raise InvalidTab(f"malformed tab: {error!r}") from error


def read_tab(path: Path) -> Tab:
    try:
        return parse_tab(json.loads(path.read_text()))
    except json.JSONDecodeError as error:
        raise InvalidTab(f"not JSON: {path}") from error
