# Scoring

- **S1** A predicted note counts only if string, fret and start are all right, the start within 50 ms. Each true note matches at most one predicted note.
- **S2** The score is the F1 over the notes of a recording, and the mean over recordings.
- **S3** Goals: 85 % on guitar alone, 80 % on full mixes, at least 15 points above Songsterr and Klangio on the same songs, tuning right on 95 % of songs.
- **S4** Only real recordings that no builder heard count. Synthetic or re-amped audio is never a score.
- **S5** A development score is always called a development score.
