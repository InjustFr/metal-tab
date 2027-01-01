import argparse
import zlib
from collections import defaultdict
from pathlib import Path

import numpy as np
import soxr
import torch

import amp
import clips
from ear import listener, load_ear
from evalset import padded
from evaluate import activations, by_playing, load_model, scores, show
from features import HOP, RATE, features

ACTS = Path("/home/user/runs/acts")


def item(clip: dict, samples: np.ndarray) -> dict:
    name = f"real-{clip['source']}-{clip['kind']}"
    return {"group": name, "name": f"{name}__{clip['name']}", "samples": samples, "notes": clip["notes"], "tuning": padded(clip["tuning"])}


def altered(clip: dict, reamp: bool, lower: int) -> tuple[dict, np.ndarray]:
    audio = clips.audio(clip).astype(np.float32)
    if reamp:
        audio = amp.double_track(audio, np.random.default_rng(zlib.crc32(clip["name"].encode())))
    ratio = 2 ** (-lower / 12)
    notes = np.array(clip["notes"], np.float64)
    notes[:, :2] /= ratio
    clip = {**clip, "notes": notes, "tuning": [pitch - lower for pitch in clip["tuning"]], "name": clip["name"] + "-reamped" * reamp + f"-lowered{lower}" * (lower > 0)}
    return clip, soxr.resample(audio, amp.RATE * ratio, RATE)


def heard_by(path: str, network: torch.nn.Module, one: dict) -> list[np.ndarray]:
    kept = ACTS / Path(path).stem / f"{one['name']}.npz"
    if not kept.exists() or kept.stat().st_mtime < Path(path).stat().st_mtime:
        kept.parent.mkdir(parents=True, exist_ok=True)
        outputs = activations(network, {**one, "features": (features(one["samples"]) * 255 + 0.5).astype(np.uint8)})
        np.savez_compressed(kept, *[out.astype(np.float16) for out in outputs])
    held = np.load(kept)
    return [held[name].astype(np.float32) for name in held.files]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("model")
    parser.add_argument("threshold", type=float)
    parser.add_argument("--ear")
    parser.add_argument("--threads", type=int, default=3)
    parser.add_argument("--reamp", action="store_true")
    parser.add_argument("--lower", type=int, default=0)
    o = parser.parse_args()
    torch.set_num_threads(o.threads)
    network = load_model(o.model)
    ear = load_ear(o.ear) if o.ear else None
    wanted = [c for c in clips.load() if clips.split(c["player"], c["piece"]) == "val" and c["notes"] and c["kind"] in (("di",) if o.reamp else ("mic", "amp", "di"))]
    print("files", len(wanted))
    rows: dict = defaultdict(list)
    for clip in wanted:
        partly = clip["source"] == "techs" and clip["piece"] in clips.PARTLY_LABELLED and clip["player"] == clips.HELD_TECHS
        one = item(*altered(clip, o.reamp, o.lower))
        made = heard_by(o.model, network, one)
        for group, row in scores([{**one, "group": by_playing([{**one, "name": one["name"].split("-reamped")[0].split("-lowered")[0]}])[0]["group"]}], [made], o.threshold, 0.4, [listener(ear, one["samples"], HOP) if ear else None]).items():
            rows[group].append(row)
            if "scales" in group and not partly:
                rows[f"{group} (fully labelled)"].append(row)
    for group, found in sorted(rows.items()):
        print(show({group: {key: float(np.mean([row[key] for row in found])) for key in found[0]}}))
