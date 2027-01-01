import numpy as np

import riffs
from riffs import compose, tuned


def test_written_riffs_stay_on_the_neck_of_the_tuned_guitar():
    for seed in range(200):
        rng = np.random.default_rng(seed)
        sources, offsets, tuning = tuned(rng)
        notes = np.array(compose(tuning, 9, rng))
        assert len(sources) == len(offsets) == len(tuning) in (6, 7, 8)
        assert min(tuning) >= 24
        assert notes[:, 2].min() >= 1 and notes[:, 2].max() <= len(tuning)
        assert notes[:, 3].min() >= 0 and notes[:, 3].max() <= 24


def test_a_note_held_past_the_end_still_fits(monkeypatch):
    class Endless:
        notes = {"P1": {}, "P2": {}}

        def take(self, *_):
            return np.ones(60 * riffs.RATE, np.float32), 0

    monkeypatch.setattr(riffs, "compose", lambda *_: [[8.5, 30.0, 6, 0, 0, 0]])
    for seed in range(6):
        audio, notes, _ = riffs.perform(Endless(), 9, np.random.default_rng(seed))
        assert len(audio) == 9 * riffs.RATE
        assert len(notes) == 1
