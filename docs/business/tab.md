# Tab

- **T1** A tab has a tuning and a list of notes ordered by start.
- **T2** A tuning lists the open pitch of each string as a MIDI number, string 1 (the thinnest) first. Standard is `[64, 59, 55, 50, 45, 40]`. A tuning has 6 to 8 strings.
- **T3** A note is `{start, end, string, fret, palmMuted, bend, confidence}`. Times are seconds from the start of the recording. `bend` is the highest rise in semitones, 0 when there is none. `confidence` is between 0 and 1.
- **T4** Strings are numbered from 1. Frets run from 0 to 24. Two notes of one string never overlap.
- **T5** The pitch of a note is its string's open pitch plus its fret.
- **T6** The player can correct a note, a tuning, and can delete or add notes. A corrected note has confidence 1. When the tuning is corrected every note keeps its pitch and moves to the nearest free string that can play it; a tuning that cannot play every note is refused.
- **T7** A tab is private to the player who made it.
- **T8** A saved tab has a name of 1 to 120 characters and at most 20,000 notes.
- **T9** When the engine found the tuning, the player confirms it or names another one before the tab opens; another one writes the tab again. A player who chose the tuning beforehand is not asked.
- **T10** A guitar tuned between two semitones is heard as the nearest one, in a found tuning as in a chosen one. How far off it is comes from its notes, never from the hum and noise between them.
