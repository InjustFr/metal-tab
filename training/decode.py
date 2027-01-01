from collections.abc import Sequence

import numpy as np

from features import HOP, RATE


SPREAD = 3


def pooled(onset: np.ndarray, tuning: Sequence[int]) -> np.ndarray:
    rows = np.array(tuning)[:, None] + np.arange(onset.shape[2])
    near = np.pad(onset, ((1, 1), (0, 0), (0, 0)))
    near = np.maximum(np.maximum(near[:-2], near[1:-1]), near[2:])
    total = np.zeros((len(onset), rows.max() + 1), np.float32)
    for string, pitch in enumerate(tuning):
        if pitch > 0:
            total[:, rows[string]] += near[:, string]
    return np.where(np.array(tuning)[:, None] > 0, total[:, rows], 0)


def one_string_per_pitch(onset: np.ndarray, tuning: Sequence[int]) -> np.ndarray:
    rows = np.array(tuning)[:, None] + np.arange(onset.shape[2])
    together = pooled(onset, tuning)
    near = np.stack([np.pad(onset, ((SPREAD, SPREAD), (0, 0), (0, 0)))[shift : shift + len(onset)] for shift in range(2 * SPREAD + 1)]).max(0)
    best = np.zeros((len(onset), rows.max() + 1), np.float32)
    for string in np.flatnonzero(np.array(tuning) > 0):
        best[:, rows[string]] = np.maximum(best[:, rows[string]], near[:, string])
    chosen = (near >= best[:, rows]) & (near > 0)
    return np.where(chosen, np.minimum(together, 1) * onset / np.maximum(near, 1e-9), 0)


def decode(onset: np.ndarray, sustain: np.ndarray, mute: np.ndarray, bend: np.ndarray, tuning: Sequence[int], onset_threshold: float, sustain_threshold: float) -> np.ndarray:
    onset = one_string_per_pitch(onset, tuning)
    frames = len(onset)
    notes = []
    for s in range(onset.shape[1]):
        level = onset[:, s].max(1)
        padded = np.pad(level, 3, constant_values=-1)
        views = np.lib.stride_tricks.sliding_window_view(padded, 7)
        starts = np.flatnonzero((level >= onset_threshold) & (views.argmax(1) == 3))
        for start, following in zip(starts, np.append(starts[1:], frames)):
            fret = onset[max(0, start - 1) : start + 2, s].sum(0).argmax()
            sounding = np.flatnonzero(sustain[start:following, s, fret] >= sustain_threshold)
            sounding = np.concatenate([[0], sounding])
            gaps = np.flatnonzero(np.diff(sounding) > 4)
            last = sounding[gaps[0]] if len(gaps) else sounding[-1]
            end = min(following, start + max(3, last + 1))
            rise = bend[start:end, s].max()
            notes.append((start * HOP / RATE, end * HOP / RATE, s + 1, fret, mute[start:end, s].mean() >= 0.5, rise if rise >= 0.3 else 0, level[start]))
    return np.array(sorted(notes), np.float64).reshape(-1, 7)
