import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BIN_COUNT, WINDOWS } from './contract.ts';
import { sliceFrames, spectrogramOf } from './spectrogram.ts';

interface FeatureFixture {
    readonly shape: readonly number[];
    readonly samples: readonly number[];
    readonly features: readonly number[];
}

const fixture = JSON.parse(readFileSync('training/fixtures/features.json', 'utf8')) as FeatureFixture;

describe('spectrogramOf', () => {
    it('gives the features the model was trained on', () => {
        const { frames, data } = spectrogramOf(Float32Array.from(fixture.samples));
        expect([WINDOWS.length, frames, BIN_COUNT]).toEqual(fixture.shape);
        const worst = fixture.features.reduce((gap, value, index) => Math.max(gap, Math.abs(value - (data[index] ?? NaN))), 0);
        expect(worst).toBeLessThan(1e-3);
    });

    it('computes a range of frames like the whole recording', () => {
        const samples = Float32Array.from(fixture.samples);
        expect(spectrogramOf(samples, { from: 3, to: 8 }).data).toEqual(sliceFrames(spectrogramOf(samples), 3, 8).data);
    });

    it('keeps silence at zero', () => {
        expect(Math.max(...spectrogramOf(new Float32Array(2000)).data)).toBe(0);
    });
});
