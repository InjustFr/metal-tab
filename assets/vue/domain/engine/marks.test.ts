import { describe, expect, it } from 'vitest';
import type { ExpectedNote } from './expected.ts';
import type { Heard, HeardNote } from './heard.ts';
import { markTake } from './marks.ts';

function expected(time: number, pitch: number, bend = 0): ExpectedNote {
    return { noteIndex: 0, time, duration: 0.5, pitch, string: 1, bend };
}

function heard(notes: readonly (readonly [number, number])[], confidence = 1): Heard {
    return {
        notes: notes.map(([time, pitch]): HeardNote => ({ time, end: time + 0.5, pitch, string: null, confidence })),
        until: 100,
        sounding: () => 0,
    };
}

const verdicts = (notes: readonly ExpectedNote[], sounds: readonly (readonly [number, number])[]): readonly string[] =>
    markTake(notes, heard(sounds), 0).marks.map(({ mark, unsure }) => (unsure ? 'unsure' : mark));
const extras = (notes: readonly ExpectedNote[], sounds: readonly (readonly [number, number])[]): readonly number[] =>
    markTake(notes, heard(sounds), 0).extras.map(({ pitch }) => pitch);

describe('markTake', () => {
    it('reports a note that the tab does not hold', () => {
        expect(extras([expected(0, 60), expected(2, 62)], [[0, 60], [1, 66], [2, 62]])).toEqual([66]);
    });

    it('keeps quiet about a note that the tab does not hold when it may not exist', () => {
        const notes = [expected(0, 60), expected(2, 62)];
        expect(markTake(notes, heard([[0, 60], [1, 66], [2, 62]], 0.75), 0).extras).toEqual([]);
    });

    it('doubts a missed note as soon as a trace of it sounds', () => {
        const trace = (share: number): Heard => ({ ...heard([]), sounding: () => share });
        expect(markTake([expected(0, 60)], trace(0.1), 0).marks[0]).toMatchObject({ mark: 'missed', unsure: true });
        expect(markTake([expected(0, 60)], trace(0.01), 0).marks[0]).toMatchObject({ mark: 'missed', unsure: false });
    });

    it('takes the pitches of a written bend for the bend', () => {
        expect(extras([expected(0, 60, 2)], [[0, 60], [0.2, 61], [0.3, 62], [0.3, 65]])).toEqual([65]);
    });

    it('takes a neighbouring pitch in the attack of a right note for the attack', () => {
        expect(extras([expected(0, 60)], [[0, 60], [0.01, 61]])).toEqual([]);
        expect(extras([expected(0, 60)], [[0, 60], [0.3, 61]])).toEqual([61]);
    });

    it('marks the one note that a player leaves out of his chords', () => {
        const chords = Array.from({ length: 10 }, (_, index) => [expected(index, 48), expected(index, 55), expected(index, 64)]).flat();
        const played = chords.filter((_, index) => index !== 5).map(({ time, pitch }) => [time, pitch] as const);
        expect(verdicts(chords, played)[5]).toBe('missed');
    });

    it('doubts itself when it keeps missing the same kind of note in chords', () => {
        const chords = Array.from({ length: 10 }, (_, index) => [expected(index, 48), expected(index, 55), expected(index, 64)]).flat();
        const played = chords.filter(({ pitch }) => pitch !== 64).map(({ time, pitch }) => [time, pitch] as const);
        const marks = verdicts(chords, played);
        expect(marks.filter((mark) => mark === 'unsure')).toHaveLength(10);
        expect(marks.filter((mark) => mark === 'right')).toHaveLength(20);
    });

    it('marks chords that were not played at all', () => {
        const chords = Array.from({ length: 10 }, (_, index) => [expected(index, 48), expected(index, 55), expected(index, 64)]).flat();
        const played = chords.slice(0, 15).map(({ time, pitch }) => [time, pitch] as const);
        expect(verdicts(chords, played).slice(15)).toEqual(Array.from({ length: 15 }, () => 'missed'));
    });
});
