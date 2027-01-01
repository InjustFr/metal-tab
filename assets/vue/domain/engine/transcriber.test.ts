import { describe, expect, it } from 'vitest';
import { ENGINE_SAMPLE_RATE } from './contract.ts';
import { noteAt, pitchOf, playedBy, tabOf } from './guitarHarness.ts';
import { createHarmonicModel } from './harmonicModel.ts';
import { createTranscriber } from './transcriber.ts';
import { STANDARD } from './tunings.ts';

const transcriber = createTranscriber(createHarmonicModel());
const melody = tabOf([noteAt(0.2, 6, 0), noteAt(0.6, 6, 3), noteAt(1, 5, 2), noteAt(1.4, 5, 5), noteAt(1.8, 4, 4)]);

describe('createTranscriber', () => {
    it('writes down a melody with its pitches and starts', async () => {
        const tab = await transcriber.transcribe(playedBy(melody, 2.4), ENGINE_SAMPLE_RATE, { tuning: STANDARD });
        expect(tab.notes.map((note) => pitchOf(STANDARD, note))).toEqual(melody.notes.map((note) => pitchOf(STANDARD, note)));
        tab.notes.forEach(({ start }, index) => expect(Math.abs(start - (melody.notes[index]?.start ?? NaN))).toBeLessThan(0.03));
    });

    it('follows a guitar tuned away from A440', async () => {
        const tab = await transcriber.transcribe(playedBy(melody, 2.4, { cents: 35 }), ENGINE_SAMPLE_RATE, { tuning: STANDARD });
        expect(tab.notes.map((note) => pitchOf(STANDARD, note))).toEqual(melody.notes.map((note) => pitchOf(STANDARD, note)));
    });

    it('gives an empty tab for silence', async () => {
        const tab = await transcriber.transcribe(new Float32Array(44100), 44100);
        expect(tab).toEqual({ tuning: STANDARD, notes: [] });
    });

    it('reports its progress up to the end', async () => {
        const shares: number[] = [];
        await transcriber.transcribe(playedBy(melody, 2.4), ENGINE_SAMPLE_RATE, {}, (share) => shares.push(share));
        expect(shares.at(-1)).toBe(1);
        expect(shares).toEqual([...shares].sort((a, b) => a - b));
    });
});
