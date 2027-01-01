import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

RATE = 44100


def decibels(value: float) -> float:
    return 10 ** (value / 20)


def high_pass(x: np.ndarray, cutoff: float, rate: int = RATE, order: int = 1) -> np.ndarray:
    return sosfilt(butter(order, cutoff, "high", fs=rate, output="sos"), x)


def low_pass(x: np.ndarray, cutoff: float, rate: int = RATE, order: int = 1) -> np.ndarray:
    return sosfilt(butter(order, cutoff, "low", fs=rate, output="sos"), x)


def peak(x: np.ndarray, centre: float, gain: float, q: float, rate: int = RATE) -> np.ndarray:
    a, w = 10 ** (gain / 40), 2 * np.pi * centre / rate
    alpha, c = np.sin(w) / (2 * q), np.cos(w)
    sos = np.array([[1 + alpha * a, -2 * c, 1 - alpha * a, 1 + alpha / a, -2 * c, 1 - alpha / a]])
    return sosfilt(sos / sos[0, 3], x)


def cabinet(rng: np.random.Generator, size: int = 2048) -> np.ndarray:
    f = np.fft.rfftfreq(4 * size, 1 / RATE)
    f[0] = 1
    octave = np.log2(f / 1000)
    low, high = rng.uniform(65, 130), rng.uniform(3800, 7000)
    gain = -10 * np.log10(1 + (low / f) ** rng.uniform(3, 6)) - 10 * np.log10(1 + (f / high) ** rng.uniform(6, 14))
    bumps = [(rng.uniform(85, 160), rng.uniform(0, 7), 0.35), (rng.uniform(300, 700), rng.uniform(-8, 2), 0.7), (rng.uniform(1800, 3800), rng.uniform(0, 9), 0.45)]
    bumps += [(rng.uniform(200, 6000), rng.normal(0, 3), rng.uniform(0.05, 0.25)) for _ in range(10)]
    for centre, height, width in bumps:
        gain += height * np.exp(-(((octave - np.log2(centre / 1000)) / width) ** 2) / 2)
    cepstrum = np.fft.irfft(gain * np.log(10) / 20)
    cepstrum[1 : len(cepstrum) // 2] *= 2
    cepstrum[len(cepstrum) // 2 + 1 :] = 0
    response = np.fft.irfft(np.exp(np.fft.rfft(cepstrum)))[:size]
    return response * np.hanning(2 * size)[size:]


def gate(x: np.ndarray, threshold: float) -> np.ndarray:
    block = 64
    level = np.sqrt(np.mean(np.pad(x, (0, -len(x) % block)).reshape(-1, block) ** 2, 1) + 1e-12)
    is_open = np.convolve(level > threshold, np.ones(21))[: len(level)] > 0
    smooth = np.convolve(is_open, np.ones(5) / 5, "same")
    return x * np.interp(np.arange(len(x)), np.arange(len(smooth)) * block, smooth)


def amplify(di: np.ndarray, rng: np.random.Generator, drive: float | None = None) -> np.ndarray:
    drive = rng.uniform(0, 1) ** 0.7 if drive is None else drive
    x = di / (np.sqrt(np.mean(di**2)) + 1e-9) * 0.05
    x = peak(x, rng.uniform(1500, 4500), rng.uniform(-4, 10), rng.uniform(0.5, 1.2))
    x = low_pass(x, rng.uniform(4000, 12000))
    x = x + rng.normal(0, decibels(rng.uniform(-95, -65)), len(x)) + decibels(rng.uniform(-100, -66)) * np.sin(2 * np.pi * rng.choice([50, 60, 100, 120]) * np.arange(len(x)) / RATE)
    if rng.random() < 0.6:
        x = gate(x, decibels(rng.uniform(-58, -42)))
    x = resample_poly(x, 2, 1)
    rate = 2 * RATE
    if rng.random() < 0.5:
        x = high_pass(x, rng.uniform(200, 720), rate)
        boosted = np.tanh(decibels(rng.uniform(6, 30)) * x)
        x = low_pass(boosted, rng.uniform(2500, 6000), rate) * 0.3
    x = high_pass(x, rng.uniform(40, 250), rate)
    for stage in range(rng.integers(2, 4)):
        bias = rng.uniform(0, 0.35)
        x = np.tanh(decibels(4 + drive * rng.uniform(14, 26)) * x + bias) - np.tanh(bias)
        x = low_pass(high_pass(x, rng.uniform(15, 90), rate), rng.uniform(6000, 14000), rate)
        x = x * (0.5 if stage else 0.7)
    x = resample_poly(x, 1, 2)
    x = peak(x, rng.uniform(80, 150), rng.uniform(-4, 7), 0.8)
    x = peak(x, rng.uniform(400, 900), rng.uniform(-14, 6), rng.uniform(0.4, 1))
    x = peak(x, rng.uniform(2500, 5000), rng.uniform(-3, 8), 0.7)
    x = np.tanh(x * rng.uniform(0.5, 2))
    x = fftconvolve(x, cabinet(rng))[: len(x)]
    if rng.random() < 0.3:
        x = room(x, rng)
    return x / (np.sqrt(np.mean(x**2)) + 1e-9) * 0.1


def room(x: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    length = int(rng.uniform(0.1, 0.8) * RATE)
    tail = rng.normal(size=length) * np.exp(-6.9 * np.arange(length) / length)
    tail = low_pass(tail, rng.uniform(2000, 7000))
    return x + fftconvolve(x, tail / np.sqrt(np.sum(tail**2)))[: len(x)] * rng.uniform(0.05, 0.35)


def double_track(di: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    first = amplify(di, rng)
    if rng.random() > 0.35:
        return first
    anchors = np.arange(0, len(di) + RATE, RATE // 2)
    drift = np.interp(np.arange(len(di)), anchors, rng.normal(0, 0.006, len(anchors)) * RATE)
    second = amplify(np.interp(np.arange(len(di)) + drift, np.arange(len(di)), di), rng)
    return first + rng.uniform(0.3, 1) * second
