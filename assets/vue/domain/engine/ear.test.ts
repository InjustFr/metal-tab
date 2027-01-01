import { describe, expect, it } from 'vitest';
import fixture from '../../../../training/fixtures/ear.json';
import { emptyActivations } from './activations.ts';
import { fretIndex, type Candidate } from './candidates.ts';
import { ENGINE_SAMPLE_RATE, HOP, STRING_COUNT } from './contract.ts';
import { spanOf, withHeardStrings } from './ear.ts';
import { imageOf } from './earImage.ts';
import { writeTab } from './transcriber.ts';
import { STANDARD } from './tunings.ts';

const silence = new Float32Array(ENGINE_SAMPLE_RATE);

function candidate(start: number, end: number, pitch: number): Candidate {
    const frame = Math.round((start * ENGINE_SAMPLE_RATE) / HOP);
    return { frame, endFrame: Math.round((end * ENGINE_SAMPLE_RATE) / HOP), pitch, confidence: 1, evidence: [0, 0, 0, 0, 1, 0] };
}

describe('imageOf', () => {
    it('gives the image the ear was trained on', () => {
        const note = { start: fixture.notes[0]?.[0] ?? NaN, pitch: fixture.pitches[0] ?? NaN, length: fixture.length, others: fixture.others };
        const image = imageOf(Float32Array.from(fixture.samples), note);
        expect(image).toHaveLength(fixture.image.length);
        const worst = fixture.image.reduce((gap, value, index) => Math.max(gap, Math.abs(value - (image[index] ?? NaN))), 0);
        expect(worst).toBeLessThan(0.005);
    });
});

describe('spanOf', () => {
    it('listens until the next note and names the pitches that sound along', () => {
        const notes = [candidate(0, 0.5, 45), candidate(0.02, 0.5, 52), candidate(0.25, 0.5, 57), candidate(0.1, 0.5, 45)];
        const { length, others } = spanOf(notes.slice(0, 3), 0);
        expect(length).toBeCloseTo(0.25, 1);
        expect(others).toEqual([52]);
        expect(spanOf(notes, 0).others).toEqual([52]);
    });

    it('listens neither too short nor too long', () => {
        expect(spanOf([candidate(0, 0.5, 45), candidate(0.06, 0.5, 47)], 0).length).toBe(0.09);
        expect(spanOf([candidate(0, 2, 45)], 0).length).toBe(0.38);
    });
});

describe('withHeardStrings', () => {
    it('replaces the evidence of every note with what the ear says', async () => {
        const notes = Array.from({ length: 70 }, (_, index) => candidate(index / 200, index / 200 + 0.1, 45 + (index % 5)));
        const heard = await withHeardStrings(notes, silence, STANDARD, (_, pitches) =>
            Promise.resolve(Float32Array.from({ length: pitches.length * STRING_COUNT }, (_value, index) => Number(index % STRING_COUNT === 5) * (pitches[Math.floor(index / STRING_COUNT)] ?? 0))));
        expect(heard.map(({ evidence }) => evidence)).toEqual(notes.map(({ pitch }) => [0, 0, 0, 0, 0, pitch]));
    });
});

describe('writeTab', () => {
    it('believes the ear when one note of a repeated riff is played on another string', async () => {
        const starts = Array.from({ length: 9 }, (_, index) => 5 + index * 20);
        const activations = emptyActivations(200);
        starts.forEach((frame) => {
            activations.onset[fretIndex(frame, 4, 5)] = 1;
        });
        const model = {
            isTrained: true,
            activate: () => Promise.reject(new Error('unused')),
            thresholds: { onset: 0.3, sustain: 0.4 },
            hearStrings: () => Promise.resolve(Float32Array.from({ length: starts.length * STRING_COUNT }, (_, index) =>
                Number(index % STRING_COUNT === (Math.floor(index / STRING_COUNT) === 4 ? 3 : 4)))),
        };
        const { notes } = await writeTab(model, silence, activations, STANDARD);
        expect(notes.map(({ string }) => string)).toEqual([5, 5, 5, 5, 4, 5, 5, 5, 5]);
    });
});
