# Training

Trains two models and exports them: the one that finds the notes ([`CONTRACT.md`](CONTRACT.md)) and the one that hears which string played each of them ([`CONTRACT-EAR.md`](CONTRACT-EAR.md)). They go to `assets/models/`. Sources and licences: [`docs/business/data.md`](../docs/business/data.md). Rules of the score: [`docs/business/scoring.md`](../docs/business/scoring.md).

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
uv run python ear_data.py synthetic --count 500
uv run python ear_data.py real --count 200
uv run python ear_train.py <ear name> --epochs 4
uv run python whole.py /home/user/runs/<name>.pt <onset threshold> --ear /home/user/runs/<ear name>.pt
uv run python export_ear.py /home/user/runs/<ear name>.pt '<scores as JSON>'
uv run python export.py /home/user/runs/<name>.pt <onset threshold> '<scores as JSON>'
```

Data sits in `/home/user/data`, runs in `/home/user/runs`; neither is committed. `train.py` and `ear_train.py --device cuda` use a graphics card.

## Experiments

Development scores: F1 in %, string + fret + start within 50 ms, true tuning given, mean over whole recordings. Real audio only. Held out: GuitarSet player 05 on the 8 pieces no training recording uses, and Guitar-TECHS P2. The onset threshold is chosen on this same set, so read them as slightly high. P2_chords Drop3_* and Set2_Maj7 are left out (loose label timing).

Command: `uv run python whole.py /home/user/runs/<name>.pt 0.4 --ear /home/user/runs/<ear>.pt` (no `--ear` for the rows without one).

| Run | GuitarSet mic, chords / solo | P2 amp, single notes | palm mute | bends | vibrato | chords | scales |
|---|---|---|---|---|---|---|---|
| signal processing (the engine's fallback) | 38.4 / 54.0 | 27.7 | 23.4 | 15.6 | 28.8 | – | – |
| `t1`: 2.4 M weights, 2000 steps of 4, 36 min on 3 cores | 60.3 / 61.9 | 28.8 | 29.8 | 29.7 | 31.3 | 42.9 | 34.7 |
| `t1` + ear `e1`: 0.6 M weights more, 117,000 example notes, 4 passes | 73.4 / 83.7 | 79.8 | 44.6 | 31.6 | 68.2 | 70.7 | 81.8 |
| **`t2` + ear `e1`, shipped**: `t2` is `t1` with 4000 steps | 72.1 / 84.9 | 80.3 | 43.9 | 35.8 | 69.2 | 71.1 | 81.7 |

The shipped pair on the other real sets: GuitarSet direct 75.4 / 84.4; P2 direct 84.2 single notes, 52.0 palm mute, 31.0 bends, 76.5 vibrato, 71.7 chords, 83.9 scales; EGSet12, twelve solos on a Telecaster through an amp, never trained on, 68.4. Its pitch and start without the string: 83.2 / 93.5 on GuitarSet mic, 93.9, 91.1, 62.7, 94.4, 95.0 and 93.2 on P2 amp, 87.0 on EGSet12.

On P2 scales, six of twelve files miss labels ([`data.md`](../docs/business/data.md)). Without those six, the shipped model scores 84.4 through the amp and 86.8 direct, against 81.7 and 83.9 with all twelve. Command: `whole.py t2_last.pt 0.4 --ear e1.pt`.

Lowered by four semitones by slowing the recording (`--lower 4`, tuning given), the shipped model keeps its score on GuitarSet (72 to 84) and P2 palm mutes (51), and loses 4 to 7 points on P2 amp chords, scales and single notes. A slowed recording does not have the slack of a string tuned down, so this is an upper bound.

### How the string is heard

The upper partials of a string are stretched by its stiffness: partial `k` sits at `k · f0 · sqrt(1 + B k²)`, and `B` differs from string to string for the same pitch. The bands of `CONTRACT.md` are a third of a semitone wide and blur it; from them a model picks the string of an isolated note 41 to 58 % of the time. The ear reads the full spectrum along stretched lines instead. Most of its examples are plucked strings computed from that physics on random guitars, so it does not learn one guitar.

Right string on real held-out notes, true pitch and start given (`ear_train.py` prints it): GuitarSet mic 84 chords, 89 solo; P2 amp 88 single notes, 88 scales, 75 chords, 76 vibrato, 59 bends, 53 palm mute; EGSet12 78. Isolated notes of EGFxSet through a Tube Screamer 86, clean 87, **through a fully driven RAT 55**, where a blind guess gets 34. High gain is the open problem.

`e2`, 150,000 notes and 6 passes, gains 5 points on GuitarSet and loses 1 to 5 on P2 and EGSet12: it starts to learn GuitarSet's guitar, and says 0.92 where it is right 86 % of the time. `e1` says 0.90 where it is right 97 %. `e1` ships.

Re-amped direct signal (`--reamp`), **synthetic tone, not a score**: GuitarSet 54.4 / 68.3; P2 29.5 single notes, 27.9 palm mute, 26.3 bends, 49.0 vibrato, 41.3 chords, 55.9 scales. Pitch and start hold (83 on single notes, 92 on scales); the string is what high gain hides.

### Does the string survive high gain?

`uv run python cue.py 60` draws the ear's pictures with the true notes of training recordings (P1, GuitarSet players 00 to 04) and EGFxSet. P1 and player 04 are direct signal re-amped by `amp.py`, **not a score**; the RAT is a real pedal. Right string in %, with the 95 % interval over notes; notes of one recording resemble each other, so the true interval is wider. The comparisons were run from scripts that are not committed.

| | Notes | Blind | `e1` direct | `e1` high gain | Same guitar, direct | Same guitar, high gain |
|---|---|---|---|---|---|---|
| P1 single notes | 138 | 32 | 79 (72-86) | 50 (44-58) | 95 | 75 (68-81) |
| P1 scales | 509 | 27 | 86 (83-89) | 42 (39-46) | 97 | 81 (77-84) |
| P1 vibrato | 136 | 31 | 76 (68-84) | 44 (37-50) | 95 | 58 (50-65) |
| P1 bends | 104 | 28 | 53 (44-62) | 40 (34-47) | 62 | 41 (33-50) |
| P1 palm mute | 138 | 32 | 38 (30-46) | 33 (27-39) | 66 | 47 (39-55) |
| EGFxSet, clean and RAT | 689 | 32 | 89 (87-92) | 51 (47-55) | 99 | 79 (75-82) |

"Same guitar" is an upper bound: the ear is tuned on that guitar and tested on frets it never heard from it. `e1` trained on P1, so its direct numbers are flattering. High gain is drive 1.5 for `e1`, 1.0 and 1.5 for the same guitar.

- The cue survives on sustained notes, and is faint on palm mutes even without an amp.
- It does not carry to an unheard guitar. Tuned on re-amped GuitarSet, the ear scores 33 to 50 on P1 and 46 on the RAT; with P1 added, 49 on the RAT; with the RAT added, 58 on P1 single notes, 46 on scales, 38 on palm mutes.
- GuitarSet misleads: the same tuning brings player 04 from 58 to 83 on solos, but naming the usual string of each pitch among the other players already gives 77, and they share one guitar.
- At high gain `e1` says 0.59 on P1 where it is right 41 % of the time. With true notes and the engine's fingering, its evidence makes player 04 worse than no evidence on chords (79 against 91). Raised to the power 0.3, it gives 91 on chords and 88 on solos instead of 79 and 80, and costs P1 single notes 11 points on direct signal. That power was picked on the files that showed the gain; the next test does not confirm it.

Making `e1` less sure, not shipped, held-out never opened. A factor per note on the ear's scores, read from its picture or from its last layer, was fitted with the tried guitar left out (`e1` itself trained on P1 and GuitarSet), then scored on notes the engine found itself. Change in points of string, fret and start against `e1`, 95 % interval over files (12 of P1, 16 of player 04; 414 notes for the RAT):

| | RAT | P1, drive 1.2 | P1 direct | Player 04, drive 1.2 | Player 04 direct |
|---|---|---|---|---|---|
| Factor from the picture | -0.2 (-1.3 +0.9) | +1.2 (-1.1 +4.5) | -0.5 (-5.2 +4.5) | +3.0 (+1.1 +5.9) | -0.1 (-0.7 +0.4) |
| The same, times 0.6 | -1.2 (-2.9 +0.4) | +0.3 (-3.6 +3.3) | -1.5 (-5.2 +0.9) | +5.0 (+2.4 +8.3) | +0.2 (-0.6 +0.9) |
| Factor from the last layer | +0.1 (-0.8 +1.0) | -1.4 (-3.1 +0.3) | -0.4 (-1.6 +0.6) | +1.9 (-0.1 +4.3) | +0.1 (-0.5 +0.6) |
| Power 0.3 everywhere | -2.6 (-4.6 -0.7) | +0.3 (-4.2 +4.5) | -9.4 (-15.0 -4.1) | +5.6 (+2.6 +8.9) | -0.3 (-1.2 +0.5) |

The rule asked for an interval above zero on the RAT and on P1. Nothing passes, and the power 0.3 row shows that even a perfect detector of high gain would not. A less sure ear names the same string; only the musical context can then change it, and the RAT notes stand alone while P1 plays drills. The gain is on real playing, all of it on GuitarSet's one guitar. Honesty does not carry to another guitar either: fitted on P1 and GuitarSet, the claim on the RAT goes from 0.63 to 0.55 where 51 % are right; fitted on the RAT and GuitarSet, the claim on P1 stays at 0.57 to 0.59 where 42 % are right, and gets worse on direct signal (0.74 to 0.84 where 72 % are right).

Averaging `e1` with the synthetic-only ear gives +3.5 (+1.5 +5.7) on the RAT, but -3.3 (-7.2 +0.2) on P1 and -5.1 (-8.3 -2.6) on player 04 at high gain.

### Older findings

Pitch and start without the string, same files: `t1` has 83.2 / 92.9 on GuitarSet mic and 92.4, 89.3, 56.8, 92.9, 93.9 and 93.2 on P2 amp; signal processing has 92.7 on P2 amp single notes.

`t1` finds the notes but does not hear the string: on isolated notes it picks the right string 31 % of the time, where a blind guess among the possible strings gets 30 %, and 32 % on P1, which it trained on. What it scores above that comes from musical context.

Basic Pitch, pitch and start only (`external.py`), on the sampled windows of `evalset.py`: GuitarSet DI 83.1, mic 81.9; P2 DI 71.9, amp 72.3. `t1` has 90.6, 88.0, 92.3 and 92.3 there. Comparison only, nothing of it ships.

What failed:

- Labels converted at 44.1 kHz drifted on two P1 recordings; the run was stopped and the data rebuilt.
- P1_chords Set1_7 has labels 70 ms off in its first half; it is left out.
- A running average of the weights with a fixed decay kept 37 % of the random start at step 500 and scored near zero; its decay now grows with the steps.
- Batches of 8 on this machine were slower per example than batches of 4 while other processes ran.
- Decoding each string on its own wrote one note on several strings at once. It raised the P2 score of `t1` by guessing twice (35.8 on single notes) and hid its pitch score (65.2). Each pitch now goes to one string.
- A network that reads the ear's guesses along the whole phrase (`hand.py`, 0.3 M weights) is not shipped. Version and weight were chosen on P1 and GuitarSet player 04, then scored on held-out notes the model found itself, with the engine's fingering and an ear trained on synthetic notes only. Without, then with: GuitarSet mic 67.4 to 76.2 chords, 59.4 to 86.7 solo; P2 amp 59.4 to 75.5 palm mute, 79.7 to 86.5 single notes, but 91.9 to 77.8 scales (96.1 to 83.9 without the six partly labelled files), 90.4 to 81.3 vibrato, 89.0 to 86.4 chords; EGSet12 76.1 to 71.2. It may have learned GuitarSet's playing habits rather than guitar in general; this is not proven. The held-out files were scored twice: a first run had left P1 out of training by mistake.
- `t3`, 4000 more steps from `t2` with half the riffs on a modelled guitar and 4 % of silence with hum, is not shipped. Threshold (0.35) and ear were chosen on P1 and GuitarSet player 04, held-out scored once, through the engine, shipped `t2` then `t3`: mean of the real groups 73.4 and 73.4, pitch and start 88.5 and 89.2; EGSet12 71.8 and 72.3; palm mute 43.4 and 42.4 through the amp, 51.2 and 50.6 direct (one file each); chords 84.4 and 84.0 amp, scales 89.1 and 88.0 amp. Of 100 true notes it starts a held note again 2.1 times against 3.4, invents 2.3 against 4.2 others, and misses 7.5 against 6.4. Re-amped palm mute, not a score: pitch and start 66.3 and 84.6. It trades false notes for missed ones.
- The synthetic-only ear against `e1`, same engine, on P1 and player 04: 66.9 and 68.8. `e1` trained on part of these recordings, so its lead is flattering; it stays because nothing shows the other is better.

### Low notes and echoes

Twelve recordings of P1 and player 04, lowered by slowing them, or with the synthetic bass of `backing.py` an octave under at equal loudness; frames below E2, standard tuning given to the model. Training players and altered sound, so a diagnosis, not a score. Shipped `t2`: 82 to 87 % of the low frames are heard. `isOctaveGhost` in the engine then throws away 15 to 20 % of them, and 50 % when re-amped and lowered by seven semitones. False low frames without that rule: 0.5 % of the sounding frames with the bass, at most 0.7 % otherwise. `t3` is alike. The model does not tell the two apart well enough for the rule to go: with sampled bass notes under a distorted guitar, one false low note alone fills up to 7.9 % of the sound (11.8 % with a loud bass), and the wrong tuning is chosen far more often without the rule. Figures in `docs/business/data.md`, "Lowered tunings". Not known: a live bass, and a real amplified guitar tuned down.
