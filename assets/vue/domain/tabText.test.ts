import { describe, expect, it } from 'vitest';
import type { TabNote } from './engine/contract.ts';
import { STANDARD_TUNING } from './tab.ts';
import { tabText } from './tabText.ts';

const note = (start: number, string: number, fret: number, over: Partial<TabNote> = {}): TabNote => ({ start, end: start + 0.1, string, fret, palmMuted: false, bend: 0, confidence: 1, ...over });

describe('plain text tab', () => {
    it('writes one line per string, chords in one column, later notes further right', () => {
        const text = tabText({ tuning: STANDARD_TUNING, notes: [note(0, 6, 0), note(0, 5, 2), note(0.25, 6, 12)] });
        expect(text.split('\n')).toEqual([
            '0:00.0',
            'E |--------|',
            'B |--------|',
            'G |--------|',
            'D |--------|',
            'A |-2------|',
            'E |-0---12-|',
            '',
        ]);
    });

    it('marks palm mutes above the strings and bends after the fret', () => {
        const text = tabText({ tuning: STANDARD_TUNING, notes: [note(0, 6, 0, { palmMuted: true }), note(0.1, 6, 0, { palmMuted: true }), note(0.5, 2, 7, { bend: 2 })] });
        expect(text).toContain('PM-');
        expect(text).toContain('7b9');
    });

    it('starts a new system before a line gets too wide', () => {
        const notes = Array.from({ length: 60 }, (_, index) => note(index * 0.2, 6, 10));
        const lines = tabText({ tuning: STANDARD_TUNING, notes }).split('\n');
        expect(Math.max(...lines.map(({ length }) => length))).toBeLessThanOrEqual(80);
        expect(lines.filter((line) => line.startsWith('0:'))).toHaveLength(3);
    });
});
