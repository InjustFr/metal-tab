from collections.abc import Callable, Sequence

import numpy as np
from scipy.optimize import linear_sum_assignment

from features import HOP, RATE

REACH = 3
GAP = 4
SHORTEST = 3
DOUBT = 0.02
Ear = Callable[[np.ndarray, np.ndarray, np.ndarray], np.ndarray]


def by_pitch(values: np.ndarray, tuning: np.ndarray) -> np.ndarray:
    total = np.zeros((len(values), tuning.max() + values.shape[2]), np.float32)
    for string in np.flatnonzero(tuning > 0):
        total[:, tuning[string] : tuning[string] + values.shape[2]] += values[:, string]
    return np.minimum(total, 1)


def starts(level: np.ndarray, threshold: float) -> np.ndarray:
    views = np.lib.stride_tricks.sliding_window_view(np.pad(level, REACH, constant_values=-1), 2 * REACH + 1)
    return np.flatnonzero((level >= threshold) & (views.argmax(1) == REACH))


def until(sounding: np.ndarray, start: int, limit: int, threshold: float) -> int:
    held = np.concatenate([[0], np.flatnonzero(sounding[start:limit] >= threshold)])
    gaps = np.flatnonzero(np.diff(held) > GAP)
    last = held[gaps[0]] if len(gaps) else held[-1]
    return min(limit, start + max(SHORTEST, last + 1))


def network_ear(onset: np.ndarray) -> Ear:
    near = np.pad(onset, ((1, 1), (0, 0), (0, 0)))

    def listen(found: np.ndarray, pitches: np.ndarray, tuning: np.ndarray) -> np.ndarray:
        frets = pitches[:, None] - tuning
        able = (tuning > 0) & (frets >= 0) & (frets < onset.shape[2])
        frames = found[:, 0].astype(int)
        at = near[:, np.arange(len(tuning))[None], np.where(able, frets, 0)]
        rows = np.arange(len(found))
        share = (at[frames, rows] + at[frames + 1, rows] + at[frames + 2, rows]) * able
        share = share / np.maximum(share.sum(1, keepdims=True), 1e-9)
        return np.where(able, share, -1)

    return listen


def place(found: np.ndarray, chances: np.ndarray) -> np.ndarray:
    strings = np.full(len(found), -1)
    first = 0
    while first < len(found):
        last = first + 1
        while last < len(found) and found[last, 0] - found[first, 0] <= REACH:
            last += 1
        part = chances[first:last]
        gain = np.where(part < 0, 0, np.log(np.maximum(part, 0) + DOUBT) + 10)
        for row, string in zip(*linear_sum_assignment(gain, maximize=True), strict=True):
            strings[first + row] = string if part[row, string] >= 0 else -1
        first = last
    return strings


def decode(onset: np.ndarray, sustain: np.ndarray, mute: np.ndarray, bend: np.ndarray, tuning: Sequence[int], onset_threshold: float, sustain_threshold: float, ear: Ear | None = None) -> np.ndarray:
    opens = np.asarray(tuning).astype(int)
    frames, level, sounding = len(onset), by_pitch(onset, opens), by_pitch(sustain, opens)
    found = []
    for pitch in np.flatnonzero(level.max(0, initial=0) >= onset_threshold):
        begins = starts(level[:, pitch], onset_threshold)
        for start, following in zip(begins, np.append(begins[1:], frames), strict=True):
            found.append((start, until(sounding[:, pitch], start, following, sustain_threshold), pitch, level[start, pitch]))
    if not found:
        return np.zeros((0, 7))
    found = np.array(sorted(found))
    pitches = found[:, 2].astype(int)
    strings = place(found, (ear or network_ear(onset))(found, pitches, opens))
    notes, following = [], np.full(len(opens), frames)
    for (start, end, pitch, sure), string in zip(found[::-1].tolist(), strings[::-1], strict=True):
        begin = int(start)
        if string < 0 or begin >= following[string]:
            continue
        finish = int(min(end, following[string]))
        following[string] = begin
        rise = bend[begin:finish, string].max()
        notes.append((begin * HOP / RATE, finish * HOP / RATE, string + 1, int(pitch) - opens[string], mute[begin:finish, string].mean() >= 0.5, rise if rise >= 0.3 else 0, sure))
    return np.array(sorted(notes), np.float64).reshape(-1, 7)
