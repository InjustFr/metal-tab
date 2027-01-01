# Coach

- **C1** The coach compares a take with a tab and gives each expected note one mark: `right`, `early`, `late`, `wrong` or `missed`. A note that the tab does not hold is `extra`.
- **C2** A note is on time within 50 ms of its expected start, measured after removing the constant delay of the player's device.
- **C3** A wrong note has the right moment and another pitch. Sound alone tells pitch reliably, not the string: a note of the right pitch on another string is not marked wrong, it is shown as a hint.
- **C4** When the coach is unsure, it says so instead of marking a mistake.
- **C5** Goal: 95 % of real mistakes marked, at most 2 false marks per 100 notes.
