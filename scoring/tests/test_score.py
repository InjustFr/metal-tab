import json
import math

import pytest

from score import mean_score, score_folders, score_recording
from tab import InvalidTab, Note, Tab, parse_tab

STANDARD = (64, 59, 55, 50, 45, 40)
DROP_D = (64, 59, 55, 50, 45, 38)


def tab(*notes, tuning=STANDARD):
    return Tab(tuning, tuple(Note(*note) for note in notes))


def shifted(source, seconds):
    return Tab(source.tuning, tuple(Note(note.start + seconds, note.string, note.fret) for note in source.notes))


RIFF = tab((0.0, 6, 0), (0.5, 6, 3), (0.5, 5, 5), (1.0, 4, 7))


def test_truth_against_itself_is_perfect():
    score = score_recording(RIFF, RIFF)
    assert (score.precision, score.recall, score.f1, score.pitch_f1, score.tuning_right) == (1, 1, 1, 1, 1)


@pytest.mark.parametrize("seconds", [0.05, -0.05])
def test_a_start_within_50_ms_counts(seconds):
    assert score_recording(RIFF, shifted(RIFF, seconds)).f1 == 1


@pytest.mark.parametrize("seconds", [0.06, -0.06])
def test_a_start_60_ms_away_does_not_count(seconds):
    score = score_recording(RIFF, shifted(RIFF, seconds))
    assert (score.f1, score.pitch_f1) == (0, 0)


def test_right_pitch_on_another_string_counts_for_pitch_only():
    score = score_recording(tab((0.0, 6, 5)), tab((0.0, 5, 0)))
    assert (score.f1, score.pitch_f1) == (0, 1)


def test_wrong_pitch_at_the_right_time_counts_for_start_only():
    score = score_recording(tab((1.0, 2, 5)), tab((1.0, 2, 6)))
    assert (score.f1, score.pitch_f1, score.start_f1) == (0, 0, 1)


def test_a_true_note_matches_one_predicted_note_at_most():
    score = score_recording(tab((0.0, 6, 0)), tab((0.0, 6, 0), (0.01, 6, 0)))
    assert (score.precision, score.recall) == (0.5, 1)
    assert score.f1 == pytest.approx(2 / 3)


def test_matching_finds_the_largest_pairing():
    truth = tab((0.00, 6, 0), (0.08, 6, 0))
    predicted = tab((0.04, 6, 0), (0.12, 6, 0))
    assert score_recording(truth, predicted).f1 == 1


def test_wrong_tuning_is_reported():
    score = score_recording(tab((0.0, 6, 2), tuning=DROP_D), tab((0.0, 6, 0)))
    assert (score.f1, score.pitch_f1, score.tuning_right) == (0, 1, 0)


def test_empty_prediction_scores_zero():
    score = score_recording(RIFF, tab())
    assert (score.precision, score.recall, score.f1) == (0, 0, 0)


def test_silence_heard_as_silence_is_perfect():
    assert score_recording(tab(), tab()).f1 == 1


def test_a_missing_tab_counts_as_zero_in_the_mean(tmp_path):
    truth, predicted = tmp_path / "truth", tmp_path / "predicted"
    content = json.dumps({"tuning": STANDARD, "notes": [{"start": 0.0, "string": 1, "fret": 0}]})
    for path in (truth / "a.json", truth / "b.json", predicted / "a.json"):
        path.parent.mkdir(exist_ok=True)
        path.write_text(content)
    scores = score_folders(truth, predicted)
    assert mean_score(scores.values()).f1 == 0.5
    assert mean_score(scores.values()).tuning_right == 0.5


@pytest.mark.parametrize("change", [{"string": 0}, {"string": 7}, {"fret": 25}, {"fret": 1.5}, {"start": math.nan}, {"start": None}])
def test_an_impossible_note_is_refused(change):
    note = {"start": 0.0, "string": 1, "fret": 0} | change
    with pytest.raises(InvalidTab):
        parse_tab({"tuning": list(STANDARD), "notes": [note]})
