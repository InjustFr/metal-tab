# Model contract, version 1

Shared by `training/` (Python) and `assets/vue/domain/engine/` (TypeScript). The Python reference is `training/features.py`; `training/fixtures/features.json` holds an input and the expected output for a test on each side.

## Front end

| Item | Value |
|---|---|
| Signal | mono float, 22050 Hz, divided by its highest absolute value over the whole recording (silence stays 0) |
| Hop | 256 samples; frame `t` is centred on sample `256 t`, so its time is `256 t / 22050` s |
| Frames | `floor(samples / 256) + 1`, zeros outside the signal |
| Windows | 4 channels, in this order: Hann (periodic) of 1024, 2048, 4096, 8192 samples; FFT size = window size |
| Magnitude | `2 · abs(FFT) / sum(window)` |
| Bands | 264, band `b` centred on MIDI `24 + b / 3`, `fc = 440 · 2^((24 + b/3 − 69) / 12)` |
| Filter | triangle on the FFT bins `k`, `w = max(0, 1 − abs(k · 22050 / N − fc) / width)`, `width = max(fc · (2^(1/36) − 1), 22050 / N)`, divided by the sum of its weights |
| Level | `v = clip(1 + log10(max(band, 1e-8)) / 4, 0, 1)`, that is −80 dB → 0 and 0 dB → 1 |

## Network

File: `assets/models/strings.onnx`, with `assets/models/strings.json` for version, thresholds and development scores.

| Name | Shape | Meaning |
|---|---|---|
| in `features` | float32 `[1, 4, T, 264]` | above |
| in `tuning` | int64 `[1, 8]` | open pitch of strings 1 to 8 (MIDI, string 1 first), 0 for a string the guitar does not have; 24 to 76 otherwise |
| out `onset` | float32 `[1, T, 8, 25]` | probability that string `s` starts fret `f` at frame `t` |
| out `sustain` | float32 `[1, T, 8, 25]` | probability that it sounds |
| out `mute` | float32 `[1, T, 8]` | probability that the sounding note is palm muted |
| out `bend` | float32 `[1, T, 8]` | semitones above the fret |
| out `pitch` | float32 `[1, T, 88]` | probability that MIDI pitch `24 + p` sounds, independent of `tuning` |

`T` is free. Long recordings go in chunks of 1024 frames with a stride of 896: keep frames 64 to 960 of each chunk, and the edges of the first and last one. The outputs are probabilities, the sigmoid is inside.

`pitch` does not depend on `tuning`: when the tuning is unknown, run once with standard tuning, choose the tuning from `pitch`, and run again.

## From probabilities to notes

`strings.json` holds `onsetThreshold`, `sustainThreshold`.

1. For each string, `o[t] = max over f of onset[t, s, f]`. Frame `t` is a start when `o[t] ≥ onsetThreshold`, `o[t]` is the highest within ±3 frames (the first one wins a tie).
2. Its fret is the `argmax` over `f` of the sum of `onset[t−1..t+1, s, f]`; its confidence is `o[t]`.
3. The note lasts while `sustain[u, s, fret] ≥ sustainThreshold`, a gap of up to 3 frames is bridged, and it ends at the latest at the next start on the same string. It lasts at least 3 frames, cut by that next start.
4. `start = t · 256 / 22050`; `palmMuted` is the mean of `mute` over the note ≥ 0.5; `bend` is the highest `bend` over the note, 0 under 0.3.

The Python reference is `training/decode.py`.
