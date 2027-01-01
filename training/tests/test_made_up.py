import numpy as np

from made_up import sequence


def test_every_made_up_note_can_be_played():
    for seed in range(60):
        notes, opens = sequence(np.random.default_rng(seed), 64)
        strings, frets = notes[:, 2], notes[:, 3]
        assert len(notes) >= 64
        assert strings.min() >= 1 and strings.max() <= len(opens)
        assert frets.min() >= 0 and frets.max() <= 24
