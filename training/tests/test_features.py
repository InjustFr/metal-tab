import json
from pathlib import Path

import numpy as np

from features import features


def test_features_match_the_fixture_shared_with_the_engine():
    fixture = json.loads((Path(__file__).parents[1] / "fixtures/features.json").read_text())
    expected = np.array(fixture["features"]).reshape(fixture["shape"])
    np.testing.assert_allclose(features(np.array(fixture["samples"])), expected, atol=1e-3)
