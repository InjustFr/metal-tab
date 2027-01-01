# The ear: which string played a note, version 1

An addition to `CONTRACT.md`, which stays as it is. `strings.onnx` finds the notes; `ear.onnx` then says, for each note found, how likely each string is. It measures how far the upper partials stretch, which grows with the stiffness of the string. Python reference: `ear.py`. Fixture: `fixtures/ear.json`.

## Listening span of a note

Input: the recording at 22050 Hz and the notes already found (`start`, `end` in seconds, `pitch` in MIDI).

- `length` = first start later than `start + 0.05` of any other note, minus `start`, kept within 0.09 and 0.38 s (0.38 when nothing follows).
- `others` = pitches of the notes with `other.start < start + length` and `other.end > start + 0.01`, without the note itself and without its own pitch.

## Image, `[4, 40, 28]`

Row `k` = 1 to 40 is the partial. Column `m` is the stiffness `B[m]`: 0, then 27 values spaced geometrically from 4e-6 to 2e-3, both included. `stretch[k, m] = k · sqrt(1 + B[m] · k²)`. `f0 = 440 · 2^((pitch − 69) / 12)`.

1. `first = round((start + 0.01) · 22050)`. `sound` = `floor(length · 22050)` samples from there, fewer at the end of the recording.
2. For windows of 8192, 4096, then 2048: take the first `min(window, sound)` samples, multiply by a **symmetric** Hann window of that exact length (`0.5 − 0.5 cos(2π i / (n − 1))`), pad with zeros to 16384, take the absolute FFT, divide by its maximum `+ 1e-9`, then `clip(1 + log10(x + 1e-9) / 4, 0, 1)`.
3. On the 8192 window only, find the fine tuning: among −40, −35 … 40 cents, the one with the highest value of `max over m of mean over k ≤ 10` of the level read at `f0 · 2^(cents / 1200) · stretch[k, m]`. The first wins a tie. All three windows use it.
4. Read each level at `f0 · 2^(cents / 1200) · stretch[k, m] · 16384 / 22050` bins, linear between neighbours, 0 from the last bin on.
5. Channels 0, 1, 2 are the windows 2048, 4096, 8192.
6. Channel 3 is the crowd: with `g = f0 · stretch[k, m]` (no fine tuning), for each other pitch of fundamental `b`: `n = max(1, round(g / b))` (half to even), `gap = g − b · n · sqrt(1 + 6e-5 · n²)`, value `exp(−(gap / 20)²)`, highest over the others, 0 without others.

The reference rounds the image to steps of 1/255; the model was trained that way, exact values are fine.

## Network

File: `assets/models/ear.onnx`, 2.5 MB.

| Name | Shape | Meaning |
|---|---|---|
| in `image` | float32 `[N, 4, 40, 28]` | above, 0 to 1 |
| in `pitch` | int64 `[N]` | MIDI pitch of the note |
| in `tuning` | int64 `[N, 8]` | open pitches as in `CONTRACT.md`, repeated for each note |
| out `strings` | float32 `[N, 8]` | probability per string, string 1 (thinnest) first, 0 where the fret would be outside 0 to 24, sum 1 |

`N` is free; 256 at a time is what the reference uses.
