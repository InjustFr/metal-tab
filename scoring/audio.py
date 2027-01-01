import wave
from pathlib import Path

import numpy as np


def read_mono(path: Path) -> tuple[np.ndarray, int]:
    with wave.open(str(path)) as recording:
        width, channels, rate = recording.getsampwidth(), recording.getnchannels(), recording.getframerate()
        raw = recording.readframes(recording.getnframes())
    usable = raw[: len(raw) - len(raw) % (width * channels)]
    octets = np.frombuffer(usable, np.uint8).reshape(-1, width)
    padded = np.zeros((len(octets), 4), np.uint8)
    padded[:, 4 - width:] = octets
    samples = padded.view("<i4").reshape(-1, channels).mean(axis=1, dtype=np.float64)
    return (samples / 2**31).astype(np.float32), rate
