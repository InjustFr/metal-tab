import sys
import time
import zlib
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import soxr
import torch

import amp
import clips
from ear import RATE, heard, image, likelihood, load_ear
from evalset import padded

HANDS = Path("/home/user/data/hands")
TONES = 3


def probabilities(ear: torch.nn.Module, samples: np.ndarray, notes: np.ndarray, pitches: np.ndarray, tuning: list[int], rng: np.random.Generator) -> np.ndarray:
    images = []
    for index in range(len(notes)):
        length, others = heard(notes, pitches, index)
        images.append(image(samples, max(0, notes[index, 0] + rng.normal(0, 0.006)), length, pitches[index], others))
    return np.concatenate([likelihood(ear, np.stack(images[i : i + 256]), pitches[i : i + 256], np.tile(padded(tuning), (len(images[i : i + 256]), 1))) for i in range(0, len(images), 256)])


def write(job: tuple[str, dict]) -> str:
    path, clip = job
    torch.set_num_threads(1)
    ear = load_ear(path)
    notes = np.array(clip["notes"], np.float64)[:, :6]
    pitches = np.array(clip["tuning"])[notes[:, 2].astype(int) - 1] + notes[:, 3].astype(int)
    audio = clips.audio(clip)
    made = []
    for tone in range(1 + TONES * (clip["kind"] == "di")):
        rng = np.random.default_rng((zlib.crc32(clip["name"].encode()), tone))
        sound = amp.double_track(audio, rng) if tone else audio
        made.append(probabilities(ear, soxr.resample(sound.astype(np.float32), amp.RATE, RATE), notes, pitches, clip["tuning"], rng))
    np.savez(HANDS / f"{clip['name']}.npz", notes=notes, tuning=padded(clip["tuning"]), chances=np.stack(made).astype(np.float32), split=clips.split(clip["player"], clip["piece"]), kind=clip["kind"], source=clip["source"])
    return clip["name"]


if __name__ == "__main__":
    HANDS.mkdir(exist_ok=True)
    wanted = [c for c in clips.load() if c["notes"] and c["kind"] in ("di", "amp", "mic") and clips.split(c["player"], c["piece"]) != "unused"]
    began = time.time()
    with Pool(3) as workers:
        for done, name in enumerate(workers.imap_unordered(write, [(sys.argv[1], clip) for clip in wanted]), 1):
            print(done, len(wanted), round(time.time() - began), name, flush=True)
