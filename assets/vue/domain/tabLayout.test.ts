import { describe, expect, it } from 'vitest';
import type { TabNote } from './engine/contract.ts';
import { bendLabel, noteAt, palmMuteRuns, pixelsPerSecond, soundingAt, visibleRange } from './tabLayout.ts';

const note = (start: number, over: Partial<TabNote> = {}): TabNote => ({ start, end: start + 0.1, string: 6, fret: 0, palmMuted: false, bend: 0, confidence: 1, ...over });

describe('tab layout', () => {
    it('spreads fast notes until their frets stop touching, within limits', () => {
        expect(pixelsPerSecond([note(0), note(1), note(2)], 30)).toBe(120);
        expect(pixelsPerSecond([note(0), note(0.1), note(0.2)], 30)).toBe(300);
        expect(pixelsPerSecond([note(0), note(0.01), note(0.02)], 30)).toBe(480);
    });

    it('groups neighbouring palm mutes into one run', () => {
        const runs = palmMuteRuns([note(0, { palmMuted: true }), note(0.2, { palmMuted: true }), note(0.4), note(0.6, { palmMuted: true })]);
        expect(runs).toEqual([{ start: 0, end: 0.30000000000000004 }, { start: 0.6, end: 0.7 }]);
    });

    it('writes bends the way tabs do', () => {
        expect([0.5, 1, 2, 3].map(bendLabel)).toEqual(['¼', '½', 'full', '1½']);
    });

    it('finds the notes on screen, long ones that started before included', () => {
        const notes = [note(0, { end: 5 }), note(1), note(3), note(9)];
        expect(visibleRange(notes, 3, 4)).toEqual([0, 2]);
    });

    it('finds the note under a finger on its string', () => {
        const notes = [note(1), note(1, { string: 5 }), note(2)];
        expect(noteAt(notes, 5, 1.05, 0.1)).toBe(1);
        expect(noteAt(notes, 4, 1.05, 0.1)).toBe(-1);
        expect(noteAt(notes, 6, 1.9, 0.15)).toBe(2);
    });

    it('knows which notes sound at a moment', () => {
        expect(soundingAt(note(1), 1.05)).toBe(true);
        expect(soundingAt(note(1), 1.2)).toBe(false);
    });
});
