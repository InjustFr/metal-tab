import numpy as np

RATE = 44100
STIFFNESS = np.array([1.5, 3.6, 8.5, 6.0, 9.5, 16.0, 24.0, 33.0]) * 1e-5
OPEN = np.array([64, 59, 55, 50, 45, 40, 35, 30])


def chosen(rng: np.random.Generator) -> list[int]:
    shift = int(rng.integers(-7, 3)) if rng.random() < 0.6 else 0
    tuning = (OPEN[: rng.choice([6, 7, 8], p=[0.8, 0.13, 0.07])] + shift).tolist()
    if rng.random() < 0.3:
        tuning[-1] -= 2
    return tuning


class Guitar:
    def __init__(self, rng: np.random.Generator, tuning: list[int] | None = None) -> None:
        self.rng = rng
        self.tuning = tuning or chosen(rng)
        slack = (OPEN[: len(self.tuning)] - self.tuning) / 12
        gauge = rng.normal(0, 0.3) + rng.normal(0, 0.25, len(self.tuning))
        self.stiffness = STIFFNESS[: len(self.tuning)] * np.exp(gauge) * 2 ** (slack * rng.uniform(0, 2))
        self.pickup = rng.uniform(0.05, 0.28)
        self.slope = rng.uniform(0.6, 1.4)
        self.detune = rng.normal(0, 4, len(self.tuning))

    def pluck(self, string: int, fret: int, seconds: float, muted: bool) -> np.ndarray:
        rng = self.rng
        t = np.arange(int(seconds * RATE), dtype=np.float32) / RATE
        base = 440 * 2 ** ((self.tuning[string - 1] + fret - 69 + (self.detune[string - 1] + rng.normal(0, 3)) / 100) / 12)
        k = np.arange(1, int(min(110, 15000 / base)) + 1)
        partials = k * base * np.sqrt(1 + self.stiffness[string - 1] * 2 ** (fret / 6) * k**2)
        k, partials = k[partials < 17000], partials[partials < 17000]
        shorter = 2 ** (fret / 12)
        hand = min(0.5, rng.uniform(0.04, 0.28) * shorter)
        level = np.sin(np.pi * k * hand) * np.abs(np.sin(np.pi * k * min(0.9, self.pickup * shorter))) / k**self.slope
        level = level * np.exp(rng.normal(0, 0.25, len(k)))
        decay = rng.uniform(0.5, 4) + 10 ** rng.uniform(-7.5, -6) * partials**2
        if muted:
            decay = decay + rng.uniform(8, 35) * (1 + partials / 2000 * rng.uniform(0, 1.5))
        phase = rng.uniform(-0.3, 0.3, len(k))
        waves = np.sin(2 * np.pi * np.outer(partials, t).astype(np.float32) + phase[:, None].astype(np.float32))
        waves *= np.exp(-np.outer(decay, t).astype(np.float32))
        sound = level.astype(np.float32) @ waves
        scratch = rng.uniform(0, 0.4) * np.abs(sound).max() * np.exp(-t * rng.uniform(100, 500))
        return sound + scratch * rng.normal(size=len(t))
