import { describe, expect, it } from 'vitest';
import { createCoach } from './coach.ts';
import { ENGINE_SAMPLE_RATE, type Tab, type TabNote } from './contract.ts';
import { noteAt, playedBy, tabOf } from './guitarHarness.ts';
import { createHarmonicModel } from './harmonicModel.ts';

const coach = createCoach(createHarmonicModel());
const frets = [[6, 0], [6, 3], [5, 2], [5, 5], [4, 4], [5, 3], [6, 5], [6, 1]] as const;
const riff = tabOf(frets.map(([string, fret], index) => noteAt(0.3 + index * 0.4, string, fret)));

function changed(index: number, change: Partial<TabNote>): Tab {
    return { ...riff, notes: riff.notes.map((note, at) => (at === index ? { ...note, ...change } : note)) };
}

async function marksOf(played: Tab, latency = 0): Promise<readonly string[]> {
    const delayed = { ...played, notes: played.notes.map((note) => ({ ...note, start: note.start + latency, end: note.end + latency })) };
    const { marks } = await coach.judge(riff, playedBy(delayed, 4), ENGINE_SAMPLE_RATE);
    return marks.map(({ mark, unsure }) => (unsure ? 'unsure' : mark));
}

const allRight = frets.map(() => 'right');

describe('createCoach', () => {
    it('marks a faithful take right, whatever the delay of the device', async () => {
        expect(await marksOf(riff)).toEqual(allRight);
        expect(await marksOf(riff, 0.17)).toEqual(allRight);
    });

    it('gives no false mark when repeated notes make the delay ambiguous', async () => {
        const chug = tabOf(Array.from({ length: 8 }, (_, index) => noteAt(0.3 + index * 0.25, 6, 0, 0.15)));
        const late = tabOf(chug.notes.map(({ start, string, fret }) => noteAt(start + 0.7, string, fret, 0.15)));
        const { latency, marks } = await coach.judge(chug, playedBy(late, 4), ENGINE_SAMPLE_RATE);
        expect(latency).toBeLessThan(0.25);
        expect(marks.filter(({ mark, unsure }) => mark !== 'right' && !unsure)).toEqual([]);
        expect(marks.filter(({ mark }) => mark === 'right').length).toBeGreaterThanOrEqual(5);
    });

    it('is unsure when the take is later than any device', async () => {
        const played = { ...riff, notes: riff.notes.map((note) => ({ ...note, start: note.start + 0.7, end: note.end + 0.7 })) };
        const { latency, marks } = await coach.judge(riff, playedBy(played, 5), ENGINE_SAMPLE_RATE);
        expect(latency).toBe(0);
        expect(marks.every(({ mark, unsure }) => mark === 'late' && unsure)).toBe(true);
    });

    it('marks a late and an early note', async () => {
        expect(await marksOf(changed(2, { start: 1.22, end: 1.45 }))).toEqual(allRight.with(2, 'late'));
        expect(await marksOf(changed(5, { start: 2.2, end: 2.5 }))).toEqual(allRight.with(5, 'early'));
    });

    it('marks a wrong and a missed note', async () => {
        expect(await marksOf(changed(3, { fret: 7 }))).toEqual(allRight.with(3, 'wrong'));
        expect(await marksOf({ ...riff, notes: riff.notes.filter((_, index) => index !== 4) })).toEqual(allRight.with(4, 'missed'));
    });

    it('judges only the passage that was played, at its speed', async () => {
        const slow = tabOf(riff.notes.slice(2, 6).map((note) => noteAt((note.start - 1) / 0.5, note.string, note.fret, 0.5)));
        const { marks } = await coach.judge(riff, playedBy(slow, 4), ENGINE_SAMPLE_RATE, { from: 1, to: 2.5, speed: 0.5 });
        expect(marks.map(({ noteIndex, mark }) => [noteIndex, mark])).toEqual([2, 3, 4, 5].map((index) => [index, 'right']));
    });

    it('marks while the player plays', async () => {
        const samples = playedBy(changed(3, { fret: 7 }), 4);
        const live = coach.listen(riff, ENGINE_SAMPLE_RATE, { latency: 0 });
        const marks = [];
        for (let from = 0; from < samples.length; from += 2048) {
            marks.push(...await live.push(samples.slice(from, from + 2048)));
        }
        expect(marks.map(({ mark }) => mark)).toEqual(allRight.with(3, 'wrong'));
        expect((await live.finish()).marks.map(({ mark }) => mark)).toEqual(allRight.with(3, 'wrong'));
    }, 20_000);
});
