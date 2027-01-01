# Scoring

- **S1** A predicted note counts only if string, fret and start are all right, the start within 50 ms. Each true note matches at most one predicted note.
- **S2** The score is the F1 over the notes of a recording, and the mean over recordings.
- **S3** Goals: 85 % on guitar alone, 80 % on full mixes, at least 15 points above Songsterr and Klangio on the same songs, tuning right on 95 % of songs.
- **S4** Only real recordings that no builder heard count. Synthetic or re-amped audio is never a score.
- **S5** A development score is always called a development score.
- **S6** The scorer also reports the F1 on pitch and start, the F1 on start alone, and whether the tuning is right. None of them replaces the score of S2.
- **S7** A recording without a valid tab scores 0 on everything. It is never left out of the mean.
- **S8** True notes carry the start heard in the audio: the measured delay of the labels is removed first.
- **S9** A bend or a vibrato is one note, with the fret where it starts. A change of pitch with its own attack is a new note. A fragment shorter than 50 ms that touches its neighbour is a slip of the tracker, not a note.

## The hidden test

- **H1** The test custodian keeps one whole Guitar-TECHS player out of reach. No builder downloads, opens or asks about that player's files. Training and development use the packs listed in `READY`, next to the development data.
- **H2** A builder hands over one command that runs as `<cmd> in.wav out.json` and writes a tab as in [T1 to T3](tab.md). It reads nothing else about the recording.
- **H3** Only the custodian runs it on the hidden audio. Every recording is renamed `in.wav`, and the output of the command is thrown away.
- **H4** The custodian reports the means over all recordings and the number of failures, nothing about a recording, a note or a mistake.
- **H5** Direct input and amp microphone get separate scores, never one average.
- **H6** Every run is logged with its date, the version tested and its aggregate. Runs are rare: a model is never tuned against this score.

## What this hidden score is not

The Guitar-TECHS score is **not** the final metal score. Its guitars are in standard tuning, its sound is clean or lightly driven, and no band plays along. It shows whether the engine hears a guitarist it never met.

The goals of S3 are met or missed only on real metal recordings: the ten songs of the product owner, or as many equivalent recordings with checked tabs, run side by side with Songsterr and Klangio. Until then, no claim of beating them is made.

## Commands

```bash
cd scoring
uv run pytest
uv run python score.py <truth folder> <predicted folder>
uv run python score_command.py "<cmd>" <audio folder> <truth folder>
uv run python guitar_techs.py <in.mid> <in.wav> <out.json>
```

`score.py` pairs `.json` tabs by path and prints every recording and the mean. `score_command.py` prints the mean only. `guitar_techs.py` turns a Guitar-TECHS recording into a true tab and prints how far its MIDI lags the audio.
