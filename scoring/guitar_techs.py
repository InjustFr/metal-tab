import argparse
import json
from collections.abc import Callable
from dataclasses import asdict, dataclass, replace
from itertools import pairwise
from pathlib import Path

import mido
import numpy as np

from alignment import Alignment, attack_strength, has_attack, measure_alignment
from audio import read_mono
from tab import HIGHEST_FRET

STRING_BY_TRACK = {"e": 1, "B": 2, "G": 3, "D": 4, "A": 5, "E": 6}
STANDARD_TUNING = (64, 59, 55, 50, 45, 40)
FAINTEST_VELOCITY = 10
STEP_GAP = 0.01
STEP_SEMITONES = 1
WOBBLE_SECONDS = 0.05
DEFAULT_TEMPO = 500_000


@dataclass(frozen=True)
class TrackedNote:
    start: float
    end: float
    string: int
    pitch: int
    velocity: int
    bend: int = 0

    @property
    def fret(self) -> int:
        return self.pitch - STANDARD_TUNING[self.string - 1]

    @property
    def is_wobble(self) -> bool:
        return self.end - self.start < WOBBLE_SECONDS


@dataclass(frozen=True)
class Conversion:
    tab: dict
    tracked_notes: int
    dropped_ghosts: int
    joined_steps: int
    alignment: Alignment


def seconds_by_event(track: mido.MidiTrack, tempos: list[tuple[int, int]], ticks_per_beat: int):
    tick, seconds, tempo, last_tick = 0, 0.0, DEFAULT_TEMPO, 0
    pending = list(tempos)
    for message in track:
        tick += message.time
        while pending and pending[0][0] <= tick:
            change_tick, next_tempo = pending.pop(0)
            seconds += mido.tick2second(change_tick - last_tick, ticks_per_beat, tempo)
            last_tick, tempo = change_tick, next_tempo
        seconds += mido.tick2second(tick - last_tick, ticks_per_beat, tempo)
        last_tick = tick
        yield seconds, message


def tempo_changes(midi: mido.MidiFile) -> list[tuple[int, int]]:
    changes = []
    for track in midi.tracks:
        tick = 0
        for message in track:
            tick += message.time
            if message.type == "set_tempo":
                changes.append((tick, message.tempo))
    return sorted(changes)


def read_string(track: mido.MidiTrack, tempos: list[tuple[int, int]], ticks_per_beat: int) -> list[TrackedNote]:
    string = STRING_BY_TRACK[track.name]
    notes, sounding, seconds = [], None, 0.0

    def stop() -> None:
        if sounding:
            notes.append(TrackedNote(sounding[0], seconds, string, *sounding[1:]))

    for seconds, message in seconds_by_event(track, tempos, ticks_per_beat):
        if message.type == "note_on" and message.velocity > 0:
            stop()
            sounding = (seconds, message.note, message.velocity)
        elif message.type in ("note_on", "note_off") and sounding and sounding[1] == message.note:
            stop()
            sounding = None
    stop()
    return notes


def read_strings(path: Path) -> list[list[TrackedNote]]:
    midi = mido.MidiFile(path)
    tempos = tempo_changes(midi)
    return [read_string(track, tempos, midi.ticks_per_beat) for track in midi.tracks if track.name in STRING_BY_TRACK]


def follows(note: TrackedNote, previous: TrackedNote | None) -> bool:
    return (
        previous is not None
        and note.start - previous.end <= STEP_GAP
        and abs(note.pitch - previous.pitch) <= STEP_SEMITONES
    )


def is_ghost(note: TrackedNote) -> bool:
    return note.velocity <= FAINTEST_VELOCITY or not 0 <= note.fret <= HIGHEST_FRET


def lengthen(note: TrackedNote, step: TrackedNote) -> TrackedNote:
    velocity = max(note.velocity, step.velocity)
    if note.is_wobble:
        return replace(step, start=note.start, velocity=velocity)
    if step.is_wobble:
        return replace(note, end=step.end, velocity=velocity)
    return replace(note, end=step.end, velocity=velocity, bend=max(note.bend, step.pitch - note.pitch))


def join_steps(string: list[TrackedNote], is_attacked: Callable[[TrackedNote], bool]) -> list[TrackedNote]:
    notes, previous = [], None
    for note in string:
        if follows(note, previous) and (
            note.is_wobble or notes[-1].is_wobble or (note.pitch != previous.pitch and not is_attacked(note))
        ):
            notes[-1] = lengthen(notes[-1], note)
        else:
            notes.append(note)
        previous = note
    return notes


def to_tab(notes: list[TrackedNote], alignment: Alignment) -> dict:
    return {
        "tuning": list(STANDARD_TUNING),
        "notes": [
            {
                "start": round(alignment.audio_time(note.start), 4),
                "end": round(alignment.audio_time(note.end), 4),
                "string": note.string,
                "fret": note.fret,
                "palmMuted": False,
                "bend": note.bend,
                "confidence": 1,
            }
            for note in sorted(notes, key=lambda note: (note.start, note.string))
        ],
    }


def convert(midi: Path, audio: Path) -> Conversion:
    strings = read_strings(midi)
    tracked = [note for string in strings for note in string]
    samples, rate = read_mono(audio)
    strength = attack_strength(samples, rate)
    alignment = measure_alignment(strength, np.array([note.start for note in tracked if not is_ghost(note)]))

    def is_attacked(note: TrackedNote) -> bool:
        return has_attack(strength, alignment.audio_time(note.start))

    joined = [note for string in strings for note in join_steps(string, is_attacked)]
    notes = [note for note in joined if not is_ghost(note)]
    return Conversion(
        tab=to_tab(notes, alignment),
        tracked_notes=len(tracked),
        joined_steps=len(tracked) - len(joined),
        dropped_ghosts=len(joined) - len(notes),
        alignment=alignment,
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("midi", type=Path)
    parser.add_argument("audio", type=Path)
    parser.add_argument("tab", type=Path)
    arguments = parser.parse_args()
    conversion = convert(arguments.midi, arguments.audio)
    arguments.tab.parent.mkdir(parents=True, exist_ok=True)
    arguments.tab.write_text(json.dumps(conversion.tab))
    summary = asdict(conversion)
    del summary["tab"]
    print(json.dumps({"notes": len(conversion.tab["notes"])} | summary))


if __name__ == "__main__":
    main()
