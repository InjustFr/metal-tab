import numpy as np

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
