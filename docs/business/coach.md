# Coach

- **C1** The coach compares a take with a tab and gives each expected note one mark: `right`, `early`, `late`, `wrong` or `missed`. A note that the tab does not hold is `extra`.
- **C2** A note is on time within 50 ms of its expected start, measured after removing the constant delay of the player's device.
- **C3** A wrong note has the right moment and another pitch. Sound alone tells pitch reliably, not the string: a note of the right pitch on another string is not marked wrong, it is shown as a hint.
- **C4** When the coach is unsure, it says so instead of marking a mistake.
- **C5** Goal: 95 % of real mistakes marked, at most 2 false marks per 100 notes.
- **C6** A device delays sound by 400 ms at most. When several delays explain a take about equally well (repeated notes), the smallest is taken and every mistake that depends on that choice is unsure. A take further off than any device is the player's: its notes are marked late or early, as unsure.
- **C7** When more than 15 % of the notes in chords that sound seem missed or wrong, the coach doubts its own hearing: those marks are unsure. A chord that does not sound at all is still missed.
- **C8** The pitches of a written bend, overtones of an expected note and a neighbouring pitch within 30 ms of its attack are never extra notes. A sound that the engine is not at least 70 % sure of is not reported as extra.
- **C9** A take on a saved tab is kept with its marks, its date and its speed, above 0 and at most twice the written one. A mark names a note of the tab, once.
