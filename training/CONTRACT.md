# Model contract

Shared by `training/` (Python) and `assets/vue/domain/engine/` (TypeScript). Constants are those of `contract.ts`. Either side may edit this file; say so in the commit message.

## Front end: samples to spectrogram

1. Mono, 22050 Hz, scaled to an RMS of 0.1 over the whole recording (live: over what was heard so far). Train with a random gain of ±10 dB so the exact level does not matter.
2. Three FFT windows: 8192, 2048, 512 samples: channels 0, 1, 2. Periodic Hann, `0.5 - 0.5 cos(2πn/N)`.
3. Frame `t` is centred on sample `t * 256`; missing samples are zeros. `frames = 1 + floor(length / 256)`. Window sample `n` reads `samples[t*256 - N/2 + n]`.
4. `magnitude[j] = |rfft(window * samples)[j]| / (N / 4)`: a sine of amplitude 1 gives 1 at its bin (N/4 is half the sum of the window).
5. 288 log-frequency bins, 3 per semitone. Centre `f[k] = 440 * 2^((24 + k/3 - 69)/12)`. Half width `h[k] = max(f[k] * (2^(1/36) - 1), 22050/N)`. Weight of FFT bin `j`: `max(0, 1 - |j*22050/N - f[k]| / h[k])`, divided by the sum of the weights of `k`.
6. `value = clamp((20*log10(banded + 1e-5) + 80) / 80, 0, 1.5)`.

Parity: `training/fixtures/spectrogram.json` holds samples and values made by the TypeScript side; Python must match to 1e-3.

## ONNX file

`public/model/notes.onnx`, opset ≤ 17, float32 (int8 if it does not lose score), aim at ≤ 10 MB and ≥ 5× real time on one CPU thread in WebAssembly.

| Name | Shape | Meaning |
|---|---|---|
| input `spectrogram` | `[1, 3, T, 288]` | T is dynamic; the engine sends chunks of up to 1024 frames and drops 64 frames at each inner edge |
| output `onset` | `[1, T, 72]` | probability that pitch `24 + p` starts at frame `t` |
| output `sustain` | `[1, T, 72]` | probability that pitch `24 + p` sounds at frame `t` |
| output `string` | `[1, T, 8, 72]` | probability that string `s + 1` (1 is the thinnest) plays pitch `24 + p`; only compared between strings at a given pitch, so a softmax over strings is fine |
| output `palmMute` | `[1, T]` | probability that what sounds is palm-muted |

All outputs are probabilities (after the sigmoid or softmax). A recording tuned away from A=440 is corrected by the engine before the model: train within ±30 cents of detune.
