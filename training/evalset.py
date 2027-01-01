import json
from pathlib import Path

import numpy as np
import soxr

import amp
import clips
from features import RATE, features
from shards import BACKING, add_backing

EVAL = Path("/home/user/data/eval")


def padded(tuning: list[int]) -> list[int]:
    return [*tuning, *[0] * (8 - len(tuning))]


def put(group: str, clip: dict, audio: np.ndarray) -> None:
    values = features(soxr.resample(audio.astype(np.float32), amp.RATE, RATE))
    np.savez(EVAL / f"{group}__{clip['name']}.npz", features=(values * 255 + 0.5).astype(np.uint8), notes=np.array(clip["notes"])[:, :6], tuning=padded(clip["tuning"]), player=clip["player"])


def build() -> None:
    EVAL.mkdir(exist_ok=True)
    tracks = sorted(BACKING.glob("*.npy"))
    for number, clip in enumerate(c for c in clips.load() if clips.split(c["player"], c["piece"]) == "val" and c["notes"]):
        audio = clips.audio(clip)
        label = f"{clip['source']}-{clip['kind']}"
        put(f"real-{label}", clip, audio)
        rng = np.random.default_rng(number)
        loud = audio
        if clip["kind"] == "di":
            loud = amp.double_track(audio, rng)
            put(f"reamp-{label}", clip, loud)
        if tracks and clip["kind"] in ("di", "amp"):
            put(f"mix-{label}", clip, add_backing(loud, rng, tracks, np.array(clip["notes"]), clip["tuning"]))


def load(groups: tuple[str, ...] = ("",)) -> list[dict]:
    found = []
    for path in sorted(EVAL.glob("*.npz")):
        if path.name.startswith(groups):
            held = np.load(path)
            found.append({"group": path.name.split("__")[0], "name": path.stem, **{key: held[key] for key in held.files}})
    return found


if __name__ == "__main__":
    build()
    print(json.dumps(sorted({e["group"] for e in load()})), len(load()))
