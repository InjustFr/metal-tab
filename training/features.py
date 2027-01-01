from functools import lru_cache

import numpy as np
from scipy.fft import rfft
from scipy.sparse import csr_array

RATE = 22050
HOP = 256
WINDOWS = (1024, 2048, 4096, 8192)
BANDS = 264
LOW_MIDI = 24


@lru_cache
def filterbank(size: int) -> csr_array:
    centres = 440 * 2 ** ((LOW_MIDI + np.arange(BANDS) / 3 - 69) / 12)
    widths = np.maximum(centres * (2 ** (1 / 36) - 1), RATE / size)
    bins = np.arange(size // 2 + 1) * RATE / size
    weights = np.maximum(0, 1 - np.abs(bins[:, None] - centres) / widths)
    return csr_array((weights / weights.sum(0)).T.astype(np.float32))


@lru_cache
def window(size: int) -> np.ndarray:
    return (0.5 - 0.5 * np.cos(2 * np.pi * np.arange(size) / size)).astype(np.float32)


def normalise(samples: np.ndarray) -> np.ndarray:
    peak = np.abs(samples).max(initial=0)
    return samples / peak if peak > 0 else samples


def spectrogram(samples: np.ndarray) -> np.ndarray:
    samples = np.asarray(samples, np.float32)
    frames = len(samples) // HOP + 1
    channels = []
    for size in WINDOWS:
        padded = np.pad(samples, (size // 2, size // 2 + HOP))
        views = np.lib.stride_tricks.sliding_window_view(padded, size)[::HOP][:frames]
        bands = np.empty((frames, BANDS), np.float32)
        for first in range(0, frames, 512):
            part = rfft(views[first : first + 512] * window(size), axis=1)
            bands[first : first + 512] = (filterbank(size) @ np.abs(part).T).T
        bands *= 2 / window(size).sum()
        channels.append(np.clip(1 + np.log10(np.maximum(bands, 1e-8)) / 4, 0, 1))
    return np.stack(channels)


def features(samples: np.ndarray) -> np.ndarray:
    return spectrogram(normalise(samples))
