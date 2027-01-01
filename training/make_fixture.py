import json
from pathlib import Path

import numpy as np

from features import RATE, features

times = np.arange(6000) / RATE
samples = np.round(0.4 * np.sin(2 * np.pi * 82.41 * times) + 0.2 * np.sin(2 * np.pi * 329.6 * times) * (times > 0.1) + 0.05 * np.sin(2 * np.pi * 3000 * times), 5)
output = features(samples)
Path(__file__).with_name("fixtures").joinpath("features.json").write_text(
    json.dumps({"rate": RATE, "shape": output.shape, "samples": samples.tolist(), "features": [round(float(v), 5) for v in output.ravel()]})
)
