from dataclasses import dataclass

import numpy as np

HOP_SECONDS = 0.002
WINDOW_SECONDS = 0.01
LARGEST_LAG = 0.25
NOTE_SEARCH = 0.06
QUIETEST = 1e-4
LARGEST_DRIFT = 0.004
DRIFT_GAIN = 1.5
SPREAD_SECONDS = 0.008
CLEAR_ATTACK = 3.0
AUDIBLE_ATTACK = 1.0
CLOSE_ERROR = 0.025
ATTACK_REACH = 0.03
LAGS = np.arange(-LARGEST_LAG, LARGEST_LAG + HOP_SECONDS / 2, HOP_SECONDS)


@dataclass(frozen=True)
class Alignment:
    lag: float
    drift: float
    attacks_heard: float
    heard_within_25_ms: float

    def audio_time(self, midi_time: float) -> float:
        return max(midi_time * (1 + self.drift) - self.lag, 0.0)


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


def support(strength: np.ndarray, starts: np.ndarray, rate: float) -> np.ndarray:
    return np.array([np.minimum(at(strength, starts * (1 + rate) - lag), CLEAR_ATTACK).sum() for lag in LAGS])


def drift_rates(duration: float) -> np.ndarray:
    steps = int(np.ceil(LARGEST_DRIFT * duration / SPREAD_SECONDS))
    return np.linspace(-LARGEST_DRIFT, LARGEST_DRIFT, 2 * steps + 1)


def spread(strength: np.ndarray) -> np.ndarray:
    reach = round(SPREAD_SECONDS / HOP_SECONDS)
    return np.max([np.roll(strength, shift) for shift in range(-reach, reach + 1)], axis=0)


def measure_lag(strength: np.ndarray, starts: np.ndarray, drift: float) -> float:
    smooth = np.convolve(support(strength, starts, drift), np.ones(5), "same")
    return float(LAGS[smooth.argmax()])


def attack_errors(strength: np.ndarray, starts: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    offsets = np.arange(-NOTE_SEARCH, NOTE_SEARCH + HOP_SECONDS / 2, HOP_SECONDS)
    nearby = np.stack([at(strength, starts + offset) for offset in offsets])
    return offsets[nearby.argmax(axis=0)], nearby.max(axis=0) >= AUDIBLE_ATTACK


def measure_drift(strength: np.ndarray, starts: np.ndarray) -> float:
    rates = drift_rates(float(starts.max()))
    wide = spread(strength)
    gains = np.array([support(wide, starts, rate).max() for rate in rates])
    if gains.max() <= DRIFT_GAIN * support(wide, starts, 0.0).max():
        return 0.0
    rough = float(rates[gains.argmax()])
    errors, heard = attack_errors(strength, starts * (1 + rough) - measure_lag(strength, starts, rough))
    close = heard & (np.abs(errors) <= CLOSE_ERROR)
    return rough + float(np.polyfit(starts[close], errors[close], 1)[0])


def has_attack(strength: np.ndarray, seconds: float) -> bool:
    offsets = np.arange(-ATTACK_REACH, ATTACK_REACH, HOP_SECONDS)
    return bool(at(strength, seconds + offsets).max() >= AUDIBLE_ATTACK)


def measure_alignment(strength: np.ndarray, starts: np.ndarray) -> Alignment:
    if not len(starts):
        return Alignment(0.0, 0.0, 0.0, 0.0)
    drift = measure_drift(strength, starts)
    lag = measure_lag(strength, starts, drift)
    errors, heard = attack_errors(strength, starts * (1 + drift) - lag)
    return Alignment(
        lag=round(lag, 4),
        drift=round(drift, 6),
        attacks_heard=float(heard.mean()),
        heard_within_25_ms=float(np.mean(np.abs(errors[heard]) <= CLOSE_ERROR)) if heard.any() else 0.0,
    )
