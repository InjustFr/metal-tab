import numpy as np

from decode import decode
from features import HOP, RATE
from score import f1, matches


def test_a_note_counts_only_with_its_string_fret_and_start():
    truth = [(1.0, 6, 0), (2.0, 5, 2)]
    assert matches(truth, [(1.04, 6, 0), (1.01, 6, 0), (2.06, 5, 2), (2.0, 4, 7)]) == 1
    assert f1(truth, truth) == 1


def test_a_true_note_matches_one_guess_at_most():
    assert matches([(1.0, 1, 1), (1.06, 1, 1)], [(0.98, 1, 1), (1.03, 1, 1)]) == 2
    assert matches([(1.0, 1, 1)], [(0.98, 1, 1), (1.03, 1, 1)]) == 1


def test_decoding_finds_the_note_its_fret_and_its_end():
    onset, sustain = np.zeros((100, 8, 25)), np.zeros((100, 8, 25))
    onset[20, 5, 3], sustain[20:50, 5, 3], sustain[52:60, 5, 3] = 0.9, 0.9, 0.9
    mute, bend = np.ones((100, 8)), np.zeros((100, 8))
    bend[30, 5] = 1.5
    notes = decode(onset, sustain, mute, bend, [64, 59, 55, 50, 45, 40, 0, 0], 0.5, 0.5)
    np.testing.assert_allclose(notes, [[20 * HOP / RATE, 60 * HOP / RATE, 6, 3, 1, 1.5, 0.9]])
