import io
import sys
import zipfile
from pathlib import Path

import numpy as np
import soundfile
import soxr

from amp import RATE, low_pass
from clips import DATA

BACKING = DATA / "backing"


def drums(archive: str, count: int) -> None:
    BACKING.mkdir(exist_ok=True)
    with zipfile.ZipFile(archive) as held:
        names = [i.filename for i in held.infolist() if i.filename.endswith(".wav") and i.file_size > 3_000_000]
        for name in np.random.default_rng(0).permutation(sorted(names))[:count]:
            sound, rate = soundfile.read(io.BytesIO(held.read(name)), dtype="float32", always_2d=True)
            mono = soxr.resample(sound.mean(1), rate, RATE)
            np.save(BACKING / f"drums_{Path(name).stem}.npy", (mono / (np.abs(mono).max() + 1e-9)).astype(np.float16))


def bass(notes: np.ndarray, tuning: list[int], size: int, rng: np.random.Generator) -> np.ndarray:
    out = np.zeros(size, np.float32)
    decay, bright = rng.uniform(0.3, 2), rng.uniform(0.5, 1.6)
    last, sounding = -1.0, 0
    for start, end, string, fret, *_ in notes:
        pitch = tuning[int(string) - 1] + int(fret) - 12
        if pitch > 52 or start < last + 0.06 and pitch >= sounding:
            continue
        begin, last, sounding = int(max(0, start + rng.normal(0, 0.008)) * RATE), start, pitch
        moment = np.arange(min(size - begin, int((end - start) * RATE))) / RATE
        base = 440 * 2 ** ((pitch - 69) / 12)
        tone = sum(np.sin(2 * np.pi * base * h * moment + rng.uniform(0, 6)) * np.exp(-moment * (0.3 + h * 0.3) / decay) / h**bright for h in range(1, 12))
        out[begin : begin + len(moment)] = tone * np.minimum(1, np.minimum(moment, moment[::-1]) * 300) if len(moment) else 0
    if rng.random() < 0.5:
        out = np.tanh(out * rng.uniform(1, 5))
    return low_pass(out, rng.uniform(800, 5000))


if __name__ == "__main__":
    drums(sys.argv[1], int(sys.argv[2]))
