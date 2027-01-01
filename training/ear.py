from collections.abc import Callable, Sequence

import numpy as np
import torch
from scipy.fft import rfft
from torch import Tensor, nn
from torch.nn import functional as F

RATE = 22050
SIZE = 16384
WINDOWS = (2048, 4096, 8192)
PARTIALS = 40
STIFFNESS = np.concatenate([[0], np.geomspace(4e-6, 2e-3, 27)])
SHIFTS = np.arange(-40, 41, 5)
LATE = 0.01
SHORTEST, LONGEST = 0.09, 0.38
TOGETHER = 0.05
USUAL = 6e-5
STRINGS = 8

number = np.arange(1, PARTIALS + 1)[:, None]
stretch = number * np.sqrt(1 + STIFFNESS * number**2)


def frequency(pitch: float) -> float:
    return 440 * 2 ** ((pitch - 69) / 12)


def sample(level: np.ndarray, bins: np.ndarray) -> np.ndarray:
    low = np.minimum(bins.astype(int), len(level) - 2)
    rest = bins - low
    return np.where(bins < len(level) - 1, level[low] * (1 - rest) + level[low + 1] * rest, 0)


def crowd(pitch: float, others: Sequence[float]) -> np.ndarray:
    grid = frequency(pitch) * stretch
    near = np.zeros_like(grid)
    for other in others:
        base = frequency(other)
        nearest = np.maximum(1, np.round(grid / base))
        gap = grid - base * nearest * np.sqrt(1 + USUAL * nearest**2)
        near = np.maximum(near, np.exp(-((gap / 20) ** 2)))
    return near


def image(samples: np.ndarray, start: float, length: float, pitch: float, others: Sequence[float]) -> np.ndarray:
    first = int(round((start + LATE) * RATE))
    sound = samples[first : first + int(length * RATE)]
    base = frequency(pitch) * SIZE / RATE
    made, shift = [], 0.0
    for size in reversed(WINDOWS):
        part = sound[:size]
        level = np.abs(rfft(part * np.hanning(len(part)), SIZE)) if len(part) else np.zeros(SIZE // 2 + 1)
        level = np.clip(1 + np.log10(level / (level.max() + 1e-9) + 1e-9) / 4, 0, 1)
        if size == max(WINDOWS):
            shift = max(SHIFTS, key=lambda cents: sample(level, base * 2 ** (cents / 1200) * stretch[:10]).mean(0).max())
        made.append(sample(level, base * 2 ** (shift / 1200) * stretch))
    return (np.stack([*reversed(made), crowd(pitch, others)]) * 255 + 0.5).astype(np.uint8)


def heard(notes: np.ndarray, pitches: np.ndarray, index: int) -> tuple[float, list[float]]:
    start = notes[index, 0]
    later = notes[:, 0][notes[:, 0] > start + TOGETHER]
    length = float(np.clip((later.min() if len(later) else np.inf) - start, SHORTEST, LONGEST))
    sounding = (notes[:, 0] < start + length) & (notes[:, 1] > start + LATE)
    sounding[index] = False
    return length, pitches[sounding & (pitches != pitches[index])].tolist()


def layer(before: int, after: int, stride: int | tuple[int, int]) -> nn.Module:
    return nn.Sequential(nn.Conv2d(before, after, 3, stride=stride, padding=1, bias=False), nn.BatchNorm2d(after), nn.GELU())


class EarNet(nn.Module):
    def __init__(self, width: int = 32) -> None:
        super().__init__()
        self.options = {"width": width}
        self.body = nn.Sequential(layer(8, width, 1), layer(width, width, (2, 1)), layer(width, width, (2, 2)), layer(width, 2 * width, (2, 1)))
        self.head = nn.Sequential(nn.Dropout(0.3), nn.Linear(2 * width * 5 * 14 + 2 * STRINGS + 1, 128), nn.GELU(), nn.Dropout(0.3), nn.Linear(128, STRINGS))
        self.register_buffer("number", torch.arange(1, PARTIALS + 1).float()[:, None], persistent=False)

    def forward(self, image: Tensor, pitch: Tensor, tuning: Tensor) -> Tensor:
        levels, crowded = image[:, :3], image[:, 3:]
        height = (pitch.float() - 69) / 12
        scale = (2.0**height * 440 / 11025)[:, None, None, None] * self.number.expand(1, 1, -1, len(STIFFNESS))
        x = torch.cat([(levels - levels.mean((2, 3), keepdim=True)) * 4, (levels - levels.mean(3, keepdim=True)) * 6, crowded, scale.clamp(max=3)], 1)
        fret = pitch[:, None] - tuning
        able = (tuning > 0) & (fret >= 0) & (fret <= 24)
        place = torch.cat([able.float(), fret.float() / 12 * able, height[:, None]], 1)
        return self.head(torch.cat([self.body(x).flatten(1), place], 1)).masked_fill(~able, -1e4)


def likelihood(net: EarNet, images: np.ndarray, pitches: np.ndarray, tuning: np.ndarray) -> np.ndarray:
    with torch.no_grad():
        return net(torch.from_numpy(images).float() / 255, torch.as_tensor(pitches).long(), torch.as_tensor(tuning).long()).softmax(1).numpy()


def listener(net: EarNet, samples: np.ndarray, hop: int) -> Callable[[np.ndarray, np.ndarray, np.ndarray], np.ndarray]:
    def listen(found: np.ndarray, pitches: np.ndarray, tuning: np.ndarray) -> np.ndarray:
        notes = np.column_stack([found[:, :2] * hop / RATE, pitches])
        images = []
        for index, (start, _, pitch) in enumerate(notes):
            length, others = heard(notes, pitches, index)
            images.append(image(samples, start, length, pitch, others))
        frets = pitches[:, None] - tuning
        chances = np.concatenate([likelihood(net, np.stack(images[i : i + 256]), pitches[i : i + 256], np.tile(tuning, (len(images[i : i + 256]), 1))) for i in range(0, len(images), 256)])
        return np.where((tuning > 0) & (frets >= 0) & (frets <= 24), chances, -1)

    return listen


def load_ear(path: str) -> EarNet:
    kept = torch.load(path, map_location="cpu", weights_only=True)
    net = EarNet(**kept["options"])
    net.load_state_dict(kept["weights"])
    return net.eval()
