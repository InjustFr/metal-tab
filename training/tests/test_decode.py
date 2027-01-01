import numpy as np

from decode import decode

TUNING = [64, 59, 55, 50, 45, 40, 0, 0]


def heard(*onsets: tuple[int, int, int, float]) -> np.ndarray:
    onset = np.zeros((100, 8, 25), np.float32)
    for frame, string, fret, chance in onsets:
        onset[frame, string - 1, fret] = chance
    blank = np.zeros((100, 8), np.float32)
    return decode(onset, np.zeros_like(onset), blank, blank, TUNING, 0.4, 0.4)[:, 2:4].tolist()


def test_one_pitch_heard_on_several_strings_is_one_note_on_the_likeliest() -> None:
    assert heard((50, 1, 0, 0.5), (50, 2, 5, 0.6), (51, 3, 9, 0.45)) == [[2, 5]]


def test_doubt_between_strings_still_makes_a_note() -> None:
    assert heard((50, 1, 0, 0.25), (50, 2, 5, 0.3)) == [[2, 5]]


def test_chord_notes_of_different_pitch_all_stay() -> None:
    assert heard((50, 6, 0, 0.9), (50, 5, 2, 0.9), (50, 4, 2, 0.9)) == [[4, 2], [5, 2], [6, 0]]


def test_the_same_pitch_played_later_on_another_string_is_a_new_note() -> None:
    assert heard((30, 1, 0, 0.9), (60, 2, 5, 0.9)) == [[1, 0], [2, 5]]
