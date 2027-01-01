import type { NoteMark } from './contract.ts';
import type { ExpectedNote } from './expected.ts';

const SAME_CHORD = 0.06;
const MOST_MISTAKES = 0.15;
const FEW_MISTAKES = 3;

function isHeard({ mark }: NoteMark): boolean {
    return mark !== 'missed' && mark !== 'wrong';
}

function isInHeardChord(expected: readonly ExpectedNote[], marks: readonly NoteMark[], index: number): boolean {
    const time = expected[index]?.time ?? NaN;
    return expected.some((other, at) => {
        const mark = marks[at];
        return at !== index && mark !== undefined && isHeard(mark) && Math.abs(other.time - time) <= SAME_CHORD;
    });
}

export function withChordDoubts(expected: readonly ExpectedNote[], marks: readonly NoteMark[]): readonly NoteMark[] {
    const inChords = new Set(marks.filter((_, index) => isInHeardChord(expected, marks, index)));
    const mistakes = new Set([...inChords].filter((mark) => !isHeard(mark)));
    return mistakes.size <= Math.max(FEW_MISTAKES, MOST_MISTAKES * inChords.size)
        ? marks
        : marks.map((mark) => (mistakes.has(mark) ? { ...mark, unsure: true } : mark));
}
