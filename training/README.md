# Training

Trains the model of [`CONTRACT.md`](CONTRACT.md) and exports it to `assets/models/`. Sources and licences: [`docs/business/data.md`](../docs/business/data.md). Rules of the score: [`docs/business/scoring.md`](../docs/business/scoring.md).

## Commands

```bash
uv sync
uv run pytest
uv run python clips.py guitarset di mix
uv run python clips.py guitarset mic mic
uv run python clips.py techs
uv run python clips.py egset12
uv run python library.py
uv run python backing.py <groove.zip> 220
uv run python evalset.py
uv run python shards.py --prefix c --count 300 --workers 3
uv run python train.py <name> --prefixes c --steps 4000
uv run python evaluate.py /home/user/runs/<name>.pt
uv run python whole.py /home/user/runs/<name>.pt <onset threshold>
uv run python export.py /home/user/runs/<name>.pt <onset threshold> '<scores as JSON>'
```

Data sits in `/home/user/data`, runs in `/home/user/runs`; neither is committed. `train.py` uses CUDA when it finds it.

## Experiments

Development scores: F1 in %, string + fret + start within 50 ms, true tuning given, mean over whole recordings. Real audio only. Held out: GuitarSet player 05 on the 8 pieces no training recording uses, and Guitar-TECHS P2. The onset threshold is chosen on this same set, so read them as slightly high. P2_chords Drop3_* and Set2_Maj7 are left out (loose label timing).

Command: `uv run python whole.py /home/user/runs/<name>.pt 0.4`

| Run | GuitarSet mic, chords / solo | P2 amp, single notes | palm mute | bends | vibrato | chords | scales |
|---|---|---|---|---|---|---|---|
| signal processing (the engine's fallback) | 38.4 / 54.0 | 27.7 | 23.4 | 15.6 | 28.8 | – | – |
| `t1`: 2.4 M weights, 2000 steps of 4, 36 min on 3 cores | 60.3 / 61.9 | 28.8 | 29.8 | 29.7 | 31.3 | 42.9 | 34.7 |

Pitch and start without the string, same files: `t1` has 83.2 / 92.9 on GuitarSet mic and 92.4, 89.3, 56.8, 92.9, 93.9 and 93.2 on P2 amp; signal processing has 92.7 on P2 amp single notes.

`t1` finds the notes but does not hear the string: on isolated notes it picks the right string 31 % of the time, where a blind guess among the possible strings gets 30 %, and 32 % on P1, which it trained on. What it scores above that comes from musical context.

Basic Pitch, pitch and start only (`external.py`), on the sampled windows of `evalset.py`: GuitarSet DI 83.1, mic 81.9; P2 DI 71.9, amp 72.3. `t1` has 90.6, 88.0, 92.3 and 92.3 there. Comparison only, nothing of it ships.

What failed:

- Labels converted at 44.1 kHz drifted on two P1 recordings; the run was stopped and the data rebuilt.
- P1_chords Set1_7 has labels 70 ms off in its first half; it is left out.
- A running average of the weights with a fixed decay kept 37 % of the random start at step 500 and scored near zero; its decay now grows with the steps.
- Batches of 8 on this machine were slower per example than batches of 4 while other processes ran.
- Decoding each string on its own wrote one note on several strings at once. It raised the P2 score of `t1` by guessing twice (35.8 on single notes) and hid its pitch score (65.2). Each pitch now goes to one string.
