import torch
from torch import Tensor, nn
from torch.nn import functional as F

STRINGS = 8
FRETS = 25
PITCHES = 88
SEMITONE = 3
HARMONICS = (-36, 0, 36, 57, 72, 84, 93, 101, 108)
MARGIN = 4


class Block(nn.Module):
    def __init__(self, width: int, dilation: int) -> None:
        super().__init__()
        self.conv = nn.Conv2d(width, width, 3, padding=(dilation, 1), dilation=(dilation, 1), bias=False)
        self.norm = nn.BatchNorm2d(width)
        self.mix = nn.Conv2d(width, width, 1)

    def forward(self, x: Tensor) -> Tensor:
        return x + self.mix(F.gelu(self.norm(self.conv(x))))


class Step(nn.Module):
    def __init__(self, width: int, dilation: int) -> None:
        super().__init__()
        self.conv = nn.Conv1d(width, width, 3, padding=dilation, dilation=dilation, bias=False)
        self.norm = nn.BatchNorm1d(width)
        self.mix = nn.Conv1d(width, width, 1)

    def forward(self, x: Tensor) -> Tensor:
        return x + self.mix(F.gelu(self.norm(self.conv(x))))


class TabNet(nn.Module):
    def __init__(self, width: int = 32, depth: int = 6, hidden: int = 256, evidence: int = 16, token: int = 64, channels: int = 4) -> None:
        super().__init__()
        self.options = {"width": width, "depth": depth, "hidden": hidden, "evidence": evidence, "token": token}
        offsets = torch.tensor([h + d for h in HARMONICS for d in (-1, 0, 1)])
        index = torch.arange(PITCHES)[:, None] * SEMITONE + offsets
        self.register_buffer("index", torch.where((index >= 0) & (index < PITCHES * SEMITONE), index + 1, 0), persistent=False)
        self.stem = nn.Sequential(nn.Conv2d(channels * len(offsets) * 2, width, 1, bias=False), nn.BatchNorm2d(width), nn.GELU())
        self.blocks = nn.Sequential(*(Block(width, d) for d in (1, 2, 4, 1, 2, 4, 1, 2)[:depth]))
        self.pitch = nn.Conv2d(width, 4, 1)
        self.evidence = nn.Conv2d(width, evidence, 1)
        gather = torch.arange(-MARGIN, FRETS)
        self.register_buffer("frets", gather, persistent=False)
        self.token = nn.Sequential(nn.Linear(len(gather) * evidence + STRINGS + 3, 2 * token), nn.GELU(), nn.Linear(2 * token, token))
        self.context = nn.Sequential(nn.Conv1d(STRINGS * token, hidden, 1), *(Step(hidden, d) for d in (1, 2, 4, 8, 16, 32, 64, 1)))
        self.drop = nn.Dropout(0.2)
        self.local = nn.Linear(evidence, 4)
        self.head = nn.Sequential(nn.Linear(hidden + token + STRINGS + 3, 2 * token), nn.GELU(), nn.Linear(2 * token, 4 * (FRETS + 1) + 4))

    def describe(self, tuning: Tensor) -> Tensor:
        present = (tuning > 0).float()
        nearest = torch.roll(tuning, 1, 1)
        interval = (nearest - tuning).float() * present * (nearest > 0).float() / 5
        pitch = (tuning.float() - 50) / 20 * present
        identity = torch.eye(STRINGS, device=tuning.device).expand(tuning.shape[0], -1, -1)
        scale = torch.stack([present, interval, pitch], 2)
        return torch.cat([identity, scale], 2)

    def forward(self, spectrogram: Tensor, tuning: Tensor) -> tuple[Tensor, ...]:
        batch, channels, frames, _ = spectrogram.shape
        odd = frames % 2
        x = F.pad(spectrogram, (1, 0, 0, odd))
        x = x[:, :, :, self.index.flatten()].reshape(batch, channels, -1, PITCHES, self.index.shape[1])
        x = x.permute(0, 2, 3, 1, 4).reshape(batch, -1, 2, PITCHES, channels * self.index.shape[1])
        x = x.permute(0, 1, 3, 2, 4).reshape(batch, -1, PITCHES, 2 * channels * self.index.shape[1])
        x = self.blocks(self.stem(x.permute(0, 3, 1, 2)))
        steps = x.shape[2]
        pitch = self.pitch(x).permute(0, 2, 1, 3).reshape(batch, steps * 2, 2, PITCHES)
        evidence = F.pad(self.evidence(x), (MARGIN, FRETS)).permute(0, 3, 2, 1)
        low = tuning.clamp(24, 24 + PITCHES - 1) - 24 + MARGIN
        rows = (low[:, :, None] + self.frets).reshape(batch, -1)
        rows = rows[:, :, None, None].expand(-1, -1, steps, evidence.shape[3])
        local = evidence.gather(1, rows).reshape(batch, STRINGS, -1, steps, evidence.shape[3])
        present = (tuning > 0).float()[:, :, None, None]
        described = self.describe(tuning)[:, :, None].expand(-1, -1, steps, -1)
        flat = local.permute(0, 1, 3, 2, 4).reshape(batch, STRINGS, steps, -1)
        tokens = self.token(torch.cat([flat, described], 3)) * present
        context = self.context(self.drop(tokens.permute(0, 1, 3, 2).reshape(batch, -1, steps))).transpose(1, 2)
        context = self.drop(context)[:, None].expand(-1, STRINGS, -1, -1)
        out = self.head(torch.cat([context, tokens, described], 3))
        frets, rest = out[..., : 4 * (FRETS + 1)], out[..., 4 * (FRETS + 1) :]
        frets = frets.reshape(batch, STRINGS, steps, 4, FRETS + 1)
        near = self.local(local[:, :, MARGIN:]).permute(0, 1, 3, 4, 2)
        frets = frets + F.pad(near, (0, 1))
        frets = frets.permute(0, 2, 3, 1, 4).reshape(batch, steps * 2, 2, STRINGS, FRETS + 1)
        rest = rest.permute(0, 2, 3, 1).reshape(batch, steps * 2, 2, STRINGS)
        return frets[:, :frames, 0], frets[:, :frames, 1], rest[:, :frames, 0], rest[:, :frames, 1], pitch[:, :frames, 0], pitch[:, :frames, 1]


class Exported(nn.Module):
    def __init__(self, net: TabNet) -> None:
        super().__init__()
        self.net = net

    def forward(self, features: Tensor, tuning: Tensor) -> tuple[Tensor, ...]:
        onset, sustain, mute, bend, _, pitch = self.net(features, tuning)
        present = (tuning > 0).float()[:, None, :]
        wide = present[..., None]
        return (onset.softmax(-1)[..., :FRETS] * wide, sustain.softmax(-1)[..., :FRETS] * wide, mute.sigmoid() * present, F.relu(bend) * present, pitch.sigmoid())
