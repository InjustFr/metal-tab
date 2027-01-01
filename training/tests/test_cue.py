import numpy as np

from cue import struck


def test_a_note_starts_where_it_first_passes_a_tenth_of_its_peak():
    sound = np.concatenate([np.full(100, 0.01), np.full(50, -0.5), np.full(50, 1.0)])

    assert struck(sound, 1000) == 0.1
