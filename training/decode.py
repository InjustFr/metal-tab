import numpy as np

from features import HOP, RATE


def decode(onset: np.ndarray, sustain: np.ndarray, mute: np.ndarray, bend: np.ndarray, onset_threshold: float, sustain_threshold: float) -> np.ndarray:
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
