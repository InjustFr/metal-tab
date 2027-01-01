import json
from pathlib import Path

import numpy as np
import soxr

import amp
import clips
from features import RATE, features
from backing import BACKING
from shards import add_backing

EVAL = Path("/home/user/data/eval")
WINDOW = 60
SAMPLED = {"scales": ("E", "Bb", "F", "Db"), "chords": ("Set2_maj", "Set3_min", "Set4_dim", "Set2_7")}


def padded(tuning: list[int]) -> list[int]:
    return [*tuning, *[0] * (8 - len(tuning))]


def put(group: str, clip: dict, audio: np.ndarray) -> None:
    values = features(soxr.resample(audio.astype(np.float32), amp.RATE, RATE))
    np.savez(EVAL / f"{group}__{clip['name']}.npz", features=(values * 255 + 0.5).astype(np.uint8), notes=np.array(clip["notes"])[:, :6], tuning=padded(clip["tuning"]), player=clip["player"])


def window(clip: dict, audio: np.ndarray, start: int) -> tuple[dict, np.ndarray]:
    notes = [[n[0] - start, n[1] - start, *n[2:]] for n in clip["notes"] if start + 0.1 <= n[0] < start + WINDOW - 0.1]
    return {**clip, "name": f"{clip['name']}@{start}", "notes": notes}, audio[start * amp.RATE : (start + WINDOW) * amp.RATE]


def windows(clip: dict, audio: np.ndarray) -> list[tuple[dict, np.ndarray]]:
    seconds = len(audio) / amp.RATE
    if seconds < 2 * WINDOW:
        return [(clip, audio)]
    return [w for w in (window(clip, audio, start) for start in range(30, int(seconds) - WINDOW, 180)) if w[0]["notes"]]


def build() -> None:
    EVAL.mkdir(exist_ok=True)
    for old in EVAL.glob("*.npz"):
        old.unlink()
    tracks = sorted(BACKING.glob("*.npy"))
    held = [c for c in clips.load() if clips.split(c["player"], c["piece"]) == "val" and c["notes"] and all(c["piece"] in some for pack, some in SAMPLED.items() if f"_{pack}-" in c["name"])]
    for number, (clip, audio) in enumerate(w for c in held for w in windows(c, clips.audio(c))):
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
