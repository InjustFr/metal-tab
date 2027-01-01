import json
import wave

import mido
import numpy as np
import pytest

from guitar_techs import convert
from score import score_recording
from tab import parse_tab

RATE = 16_000
OPEN_A = 45
PLUCKS = [0.5, 1.1, 1.9, 2.4, 3.3, 4.0, 4.6, 5.5, 6.1, 7.0]


def write_audio(path, starts, length=10.0, rate=RATE):
    noise = np.random.default_rng(1)
    samples = np.zeros(int(length * rate))
    for start in starts:
        decay = np.exp(-np.arange(rate // 2) / (rate / 10))
        begin = round(start * rate)
        samples[begin: begin + len(decay)] += 0.2 * decay * noise.standard_normal(len(decay))
    with wave.open(str(path), "wb") as recording:
        recording.setnchannels(1)
        recording.setsampwidth(3)
        recording.setframerate(rate)
        octets = (samples.clip(-1, 1) * (2**31 - 1)).astype("<i4").view(np.uint8).reshape(-1, 4)
        recording.writeframes(octets[:, 1:].tobytes())


def write_midi(path, notes, track_name="A"):
    midi = mido.MidiFile(ticks_per_beat=1000)
    tempo = midi.add_track("tempo")
    tempo.append(mido.MetaMessage("set_tempo", tempo=1_000_000))
    track, now = midi.add_track(track_name), 0
    for start, end, pitch, velocity in notes:
        track.append(mido.Message("note_on", note=pitch, velocity=velocity, time=round(start * 1000) - now))
        track.append(mido.Message("note_off", note=pitch, time=round((end - start) * 1000)))
        now = round(end * 1000)
    midi.save(path)


def convert_recording(folder, plucks, notes):
    write_audio(folder / "a.wav", plucks)
    write_midi(folder / "a.mid", notes)
    return convert(folder / "a.mid", folder / "a.wav")


@pytest.mark.parametrize("lag", [0.0, 0.04, -0.03])
def test_a_constant_lag_is_measured_and_removed(tmp_path, lag):
    conversion = convert_recording(tmp_path, PLUCKS, [(start + lag, start + lag + 0.3, OPEN_A + 3, 90) for start in PLUCKS])
    assert conversion.alignment.lag == pytest.approx(lag, abs=0.004)
    assert conversion.alignment.drift == 0
    assert [note["start"] for note in conversion.tab["notes"]] == pytest.approx(PLUCKS, abs=0.005)


def test_a_drifting_clock_is_measured_and_removed(tmp_path):
    plucks = list(np.linspace(0.5, 90, 60) + np.tile([0, 0.13, 0.29], 20))
    write_audio(tmp_path / "a.wav", plucks, length=95)
    write_midi(tmp_path / "a.mid", [(start / 1.0023, start / 1.0023 + 0.2, OPEN_A, 90) for start in plucks])
    conversion = convert(tmp_path / "a.mid", tmp_path / "a.wav")
    assert conversion.alignment.drift == pytest.approx(0.0023, abs=0.0002)
    assert [note["start"] for note in conversion.tab["notes"]] == pytest.approx(plucks, abs=0.012)


@pytest.mark.parametrize("rate", [22_050, 44_100, 48_000])
def test_times_do_not_depend_on_the_sample_rate(tmp_path, rate):
    plucks = list(np.linspace(0.5, 90, 60) + np.tile([0, 0.13, 0.29], 20))
    write_audio(tmp_path / "a.wav", plucks, length=95, rate=rate)
    write_midi(tmp_path / "a.mid", [(start, start + 0.2, OPEN_A, 90) for start in plucks])
    conversion = convert(tmp_path / "a.mid", tmp_path / "a.wav")
    assert conversion.alignment.drift == 0
    assert [note["start"] for note in conversion.tab["notes"]] == pytest.approx(plucks, abs=0.005)


def test_steps_without_an_attack_become_one_bent_note(tmp_path):
    bent = [(1.1, 1.2, 50, 90), (1.2, 1.3, 51, 40), (1.3, 1.5, 52, 10)]
    straight = [(start, start + 0.2, 50, 90) for start in PLUCKS if start != 1.1]
    conversion = convert_recording(tmp_path, PLUCKS, sorted(bent + straight))
    assert len(conversion.tab["notes"]) == len(PLUCKS)
    assert conversion.tab["notes"][1] == pytest.approx({
        "start": 1.1, "end": 1.5, "string": 5, "fret": 5, "palmMuted": False, "bend": 2, "confidence": 1,
    }, abs=0.005)


def test_a_step_with_an_attack_stays_a_note(tmp_path):
    notes = [(start, start + 0.2, 50, 90) for start in PLUCKS] + [(7.2, 7.4, 51, 40)]
    conversion = convert_recording(tmp_path, [*PLUCKS, 7.2], notes)
    assert [note["fret"] for note in conversion.tab["notes"][-2:]] == [5, 6]


@pytest.mark.parametrize("wobble", [(1.1, 1.13, 51, 90), (1.3, 1.33, 51, 90)])
def test_a_wobble_of_the_tracker_is_no_note_and_no_bend(tmp_path, wobble):
    held = (1.13, 1.33, 50, 90) if wobble[0] == 1.1 else (1.1, 1.3, 50, 90)
    others = [(start, start + 0.2, 50, 90) for start in PLUCKS if start != 1.1]
    conversion = convert_recording(tmp_path, [*PLUCKS, wobble[0]], sorted([wobble, held, *others]))
    second = conversion.tab["notes"][1]
    assert len(conversion.tab["notes"]) == len(PLUCKS)
    assert (second["fret"], second["bend"], second["start"]) == (5, 0, pytest.approx(1.1, abs=0.005))


def test_faint_notes_are_dropped_as_ghosts(tmp_path):
    notes = [(start, start + 0.2, 50, 90) for start in PLUCKS] + [(8.0, 8.2, 57, 10)]
    conversion = convert_recording(tmp_path, PLUCKS, notes)
    assert (len(conversion.tab["notes"]), conversion.dropped_ghosts) == (len(PLUCKS), 1)


def test_a_converted_tab_can_be_scored(tmp_path):
    conversion = convert_recording(tmp_path, PLUCKS, [(start, start + 0.3, OPEN_A, 90) for start in PLUCKS])
    tab = parse_tab(json.loads(json.dumps(conversion.tab)))
    assert score_recording(tab, tab).f1 == 1
