import json
from pathlib import Path

import numpy as np

from ear import heard, image
from features import RATE, features

times = np.arange(6000) / RATE
samples = np.round(0.4 * np.sin(2 * np.pi * 82.41 * times) + 0.2 * np.sin(2 * np.pi * 329.6 * times) * (times > 0.1) + 0.05 * np.sin(2 * np.pi * 3000 * times), 5)
output = features(samples)
Path(__file__).with_name("fixtures").joinpath("features.json").write_text(
    json.dumps({"rate": RATE, "shape": output.shape, "samples": samples.tolist(), "features": [round(float(v), 5) for v in output.ravel()]})
)

number = np.arange(1, 30)
times = np.arange(int(0.6 * RATE)) / RATE
waves = [np.sin(2 * np.pi * np.outer(base * number * np.sqrt(1 + stiffness * number**2), times)).T @ (1 / number) for base, stiffness in ((110.0, 1e-4), (164.8, 4e-5))]
samples = np.round(0.1 * (waves[0] + waves[1]) * np.exp(-3 * times), 5)
notes = np.array([[0.05, 0.55], [0.05, 0.55], [0.35, 0.55]])
pitches = np.array([45, 52, 57])
length, others = heard(notes, pitches, 0)
Path(__file__).with_name("fixtures").joinpath("ear.json").write_text(
    json.dumps({"rate": RATE, "samples": samples.tolist(), "notes": notes.tolist(), "pitches": pitches.tolist(), "length": length, "others": others, "image": (image(samples, 0.05, length, 45, others) / 255).round(4).ravel().tolist()})
)
