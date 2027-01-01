from dataclasses import dataclass

import numpy as np

HOP_SECONDS = 0.002
WINDOW_SECONDS = 0.01
LARGEST_LAG = 0.07
NOTE_SEARCH = 0.06
QUIETEST = 1e-4
CLEAR_ATTACK = 3.0
AUDIBLE_ATTACK = 1.0
CLOSE_ERROR = 0.025
ATTACK_REACH = 0.03
LAGS = np.arange(-LARGEST_LAG, LARGEST_LAG + HOP_SECONDS / 2, HOP_SECONDS)


@dataclass(frozen=True)
class Alignment:
    lag: float
    attacks_heard: float
    heard_within_25_ms: float

    def audio_time(self, midi_time: float) -> float:
        return max(midi_time - self.lag, 0.0)


def attack_strength(samples: np.ndarray, rate: int) -> np.ndarray:
    window = round(rate * WINDOW_SECONDS)
    edges = np.diff(samples, prepend=samples[:1]).astype(np.float64)
    silence = np.zeros(window)
    energy = np.cumsum(np.concatenate([silence, edges**2, silence]))
    count = int(np.ceil(len(samples) / (rate * HOP_SECONDS)))
    frames = np.minimum(np.rint(np.arange(count) * rate * HOP_SECONDS).astype(int), len(samples) - 1)
    before = energy[frames + window - 1] - energy[np.maximum(frames - 1, 0)]
    after = energy[frames + 2 * window - 1] - energy[frames + window - 1]
    floor = max(before.max(), after.max()) * QUIETEST**2 + 1e-20
    return np.maximum(np.log(after + floor) - np.log(before + floor), 0)


def at(strength: np.ndarray, seconds: np.ndarray) -> np.ndarray:
    frames = np.rint(seconds / HOP_SECONDS).astype(int)
    inside = (frames >= 0) & (frames < len(strength))
    return np.where(inside, strength[np.clip(frames, 0, len(strength) - 1)], 0)


def measure_lag(strength: np.ndarray, starts: np.ndarray) -> float:
    support = [np.minimum(at(strength, starts - lag), CLEAR_ATTACK).sum() for lag in LAGS]
    return float(LAGS[np.convolve(support, np.ones(5), "same").argmax()])


def attack_errors(strength: np.ndarray, starts: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    offsets = np.arange(-NOTE_SEARCH, NOTE_SEARCH + HOP_SECONDS / 2, HOP_SECONDS)
    nearby = np.stack([at(strength, starts + offset) for offset in offsets])
    return offsets[nearby.argmax(axis=0)], nearby.max(axis=0) >= AUDIBLE_ATTACK


def has_attack(strength: np.ndarray, seconds: float) -> bool:
    offsets = np.arange(-ATTACK_REACH, ATTACK_REACH, HOP_SECONDS)
    return bool(at(strength, seconds + offsets).max() >= AUDIBLE_ATTACK)


def measure_alignment(strength: np.ndarray, starts: np.ndarray) -> Alignment:
    if not len(starts):
        return Alignment(0.0, 0.0, 0.0)
    lag = measure_lag(strength, starts)
    errors, heard = attack_errors(strength, starts - lag)
    return Alignment(
        lag=round(lag, 4),
        attacks_heard=float(heard.mean()),
        heard_within_25_ms=float(np.mean(np.abs(errors[heard]) <= CLOSE_ERROR)) if heard.any() else 0.0,
    )
