import { describe, expect, it } from 'vitest';
import type { Tab, TabNote } from './engine/contract.ts';
import { addNote, correctNote, pitchOf, removeNote, retune, STANDARD_TUNING, TabRefusal, samePitchOn } from './tab.ts';

const note = (over: Partial<TabNote> = {}): TabNote => ({ start: 1, end: 1.5, string: 6, fret: 0, palmMuted: false, bend: 0, confidence: 0.4, ...over });
const tab = (...notes: TabNote[]): Tab => ({ tuning: STANDARD_TUNING, notes });

describe('tab', () => {
    it('reads the pitch of a note from its string and fret (T5)', () => {
        expect(pitchOf(STANDARD_TUNING, note({ string: 6, fret: 3 }))).toBe(43);
    });

    it('gives a corrected note confidence 1 (T6)', () => {
        expect(correctNote(tab(note()), 0, { fret: 5 }).notes[0]).toEqual(note({ fret: 5, confidence: 1 }));
    });

    it('refuses a fret outside 0 to 24 and a string the tuning does not have (T4)', () => {
        for (const change of [{ fret: -1 }, { fret: 25 }, { string: 0 }, { string: 7 }]) {
            expect(() => correctNote(tab(note()), 0, change)).toThrow(TabRefusal);
        }
    });

    it('refuses two notes of one string at once (T4)', () => {
        const two = tab(note({ string: 5 }), note({ string: 6 }));
        expect(() => correctNote(two, 0, { string: 6 })).toThrow(new TabRefusal('overlap'));
    });

    it('accepts a note that starts when the previous one ends', () => {
        const two = tab(note({ start: 0, end: 1, string: 5 }), note({ start: 1, end: 2, string: 6 }));
        expect(correctNote(two, 0, { string: 6 }).notes).toHaveLength(2);
    });

    it('keeps notes ordered by start when one is added (T1)', () => {
        const added = addNote(tab(note({ start: 2, end: 3 })), note({ start: 1, end: 1.5 }));
        expect(added.notes.map(({ start }) => start)).toEqual([1, 2]);
        expect(added.notes[0]?.confidence).toBe(1);
    });

    it('shortens an added note that would run into the next one of its string', () => {
        const added = addNote(tab(note({ start: 1.2, end: 2 })), note({ start: 1, end: 1.5 }));
        expect(added.notes[0]?.end).toBe(1.2);
    });

    it('removes a note (T6)', () => {
        expect(removeNote(tab(note(), note({ string: 5 })), 0).notes.map(({ string }) => string)).toEqual([5]);
    });
});

describe('retuning', () => {
    it('keeps what was heard: frets move, pitches stay', () => {
        const dropD = [64, 59, 55, 50, 45, 38];
        expect(retune(tab(note({ fret: 1 })), dropD)).toEqual({ tuning: dropD, notes: [note({ fret: 3 })] });
    });

    it('moves a note its string can no longer play to one that can', () => {
        const moved = retune(tab(note({ string: 5, fret: 0 })), [64, 59, 55, 50, 47, 40]);
        expect(moved.notes[0]).toEqual(note({ string: 6, fret: 5 }));
    });

    it('refuses a tuning that cannot play every note', () => {
        expect(() => retune(tab(note({ fret: 0 })), [64, 59, 55, 50, 45, 42])).toThrow(new TabRefusal('unplayable'));
    });

    it('finds the same pitch on another string, when the neck allows it', () => {
        expect(samePitchOn(STANDARD_TUNING, { string: 6, fret: 7 }, 5)).toBe(2);
        expect(samePitchOn(STANDARD_TUNING, { string: 6, fret: 2 }, 5)).toBeNull();
        expect(samePitchOn(STANDARD_TUNING, { string: 6, fret: 2 }, 7)).toBeNull();
    });
});
