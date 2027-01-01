import sys

import numpy as np
import soxr
import torch

import amp
import clips
from evalset import padded
from evaluate import activations, by_playing, load_model, scores, show
from features import RATE, features


def item(clip: dict) -> dict:
    values = features(soxr.resample(clips.audio(clip).astype(np.float32), amp.RATE, RATE))
    name = f"real-{clip['source']}-{clip['kind']}"
    return {"group": name, "name": f"{name}__{clip['name']}", "features": (values * 255 + 0.5).astype(np.uint8), "notes": clip["notes"], "tuning": padded(clip["tuning"])}


if __name__ == "__main__":
    torch.set_num_threads(3)
    network = load_model(sys.argv[1])
    threshold = float(sys.argv[2])
    wanted = [c for c in clips.load() if clips.split(c["player"], c["piece"]) == "val" and c["notes"] and c["kind"] in ("mic", "amp", "di")]
    held = by_playing([item(clip) for clip in wanted])
    print("files", len(held))
    for group, row in sorted(scores(held, [activations(network, one) for one in held], threshold, 0.4).items()):
        print(show({group: row}))
