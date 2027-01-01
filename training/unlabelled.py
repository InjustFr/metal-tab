import numpy as np
import soxr

import amp
import clips

RATE = 22050
SLOT = 0.5
STRUCK, CLEAR, LOUD = 6, 0.8, 15


def loudness(sound: np.ndarray, begin: float, end: float) -> float:
    part = sound[max(0, int(begin * RATE)) : max(1, int(end * RATE))]
    return 20 * np.log10(np.sqrt(np.mean(part**2)) + 1e-6) if len(part) else -120


def rise(sound: np.ndarray, at: float) -> float:
    return max(loudness(sound, at + d + 0.02, at + d + 0.09) - loudness(sound, at + d - 0.09, at + d - 0.02) for d in (-0.03, 0, 0.03))


def clarity(sound: np.ndarray, at: float) -> float:
    part = sound[int((at + 0.03) * RATE) : int((at + 0.18) * RATE)]
    agreement = np.fft.irfft(np.abs(np.fft.rfft(part * np.hanning(len(part)), 65536)) ** 2)
    return agreement[int(RATE / 1400) : int(RATE / 75)].max() / (agreement[0] + 1e-12)


def unlabelled(sound: np.ndarray, notes: np.ndarray) -> list[float]:
    starts = np.unique(notes[:, 0])
    phase = np.angle(np.mean(np.exp(2j * np.pi * starts / SLOT))) / (2 * np.pi) * SLOT
    slots = np.arange(phase, min(notes[-1, 1], len(sound) / RATE - 0.5), SLOT)
    slots = slots[slots > starts[0] - 0.1]
    gap = np.abs(slots[:, None] - starts).min(1)
    usual = np.median([loudness(sound, at + 0.02, at + 0.2) for at in slots[gap <= 0.05]])
    return [round(float(at), 2) for at in slots[gap > 0.15] if rise(sound, at) > STRUCK and clarity(sound, at) > CLEAR and loudness(sound, at + 0.02, at + 0.2) > usual - LOUD]


if __name__ == "__main__":
    for clip in clips.load():
        if clip["source"] == "techs" and clip["kind"] == "di" and "scales" in clip["name"]:
            found = unlabelled(soxr.resample(clips.audio(clip), amp.RATE, RATE), np.array(clip["notes"]))
            print(clip["name"], "labels", len(clip["notes"]), "struck without a label", len(found), found[:5])
