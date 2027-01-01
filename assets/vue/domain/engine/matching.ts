import type { ExpectedNote } from './expected.ts';
import type { HeardNote } from './heard.ts';

const REACH = 0.25;
const UNMATCHED = 1;
const DOUBT = 0.5;

function pairCost(expected: ExpectedNote, heard: HeardNote, latency: number): number {
    const gap = Math.abs(heard.time - latency - expected.time);
    return gap > REACH ? Infinity : 2 * (gap / REACH) ** 1.5 * UNMATCHED + DOUBT * (1 - heard.confidence);
}

function align(expected: readonly ExpectedNote[], heard: readonly HeardNote[], latency: number): readonly (readonly [ExpectedNote, HeardNote])[] {
    const width = heard.length + 1;
    const costs = new Float64Array((expected.length + 1) * width).fill(Infinity);
    const choices = new Uint8Array(costs.length);
    expected.concat(expected.slice(0, 1)).forEach((_, row) => {
        for (let column = 0; column < width; column += 1) {
            const at = row * width + column;
            const note = expected[row - 1];
            const sound = heard[column - 1];
            const skipNote = note ? (costs[at - width] ?? Infinity) + UNMATCHED : Infinity;
            const skipSound = sound ? (costs[at - 1] ?? Infinity) + UNMATCHED * sound.confidence : Infinity;
            const pair = note && sound ? (costs[at - width - 1] ?? Infinity) + pairCost(note, sound, latency) : Infinity;
            const best = at === 0 ? 0 : Math.min(skipNote, skipSound, pair);
            costs[at] = best;
            choices[at] = best === pair ? 2 : Number(best === skipNote);
        }
    });
    return traceBack(expected, heard, choices);
}

function traceBack(
    expected: readonly ExpectedNote[], heard: readonly HeardNote[], choices: Uint8Array,
): readonly (readonly [ExpectedNote, HeardNote])[] {
    const pairs: (readonly [ExpectedNote, HeardNote])[] = [];
    let row = expected.length;
    let column = heard.length;
    while (row > 0 || column > 0) {
        const choice = choices[row * (heard.length + 1) + column];
        const note = expected[row - 1];
        const sound = heard[column - 1];
        if (choice === 2 && note && sound) {
            pairs.push([note, sound]);
        }
        row -= choice === 0 ? 0 : 1;
        column -= choice === 1 ? 0 : 1;
    }
    return pairs;
}

export function matchPitches(expected: readonly ExpectedNote[], heard: readonly HeardNote[], latency: number): ReadonlyMap<ExpectedNote, HeardNote> {
    const pitches = [...new Set(expected.map(({ pitch }) => pitch))];
    return new Map(pitches.flatMap((pitch) => align(
        expected.filter((note) => note.pitch === pitch),
        heard.filter((note) => note.pitch === pitch),
        latency,
    )));
}
