import { describe, expect, it } from 'vitest';
import { ENGINE_SAMPLE_RATE } from './contract.ts';
import { detuneOf } from './detune.ts';

const SECONDS = 20;

function sung(pitchAt: (time: number) => number): Float32Array {
    let phase = 0;
    return Float32Array.from({ length: SECONDS * ENGINE_SAMPLE_RATE }, (_, index) => {
        phase += (2 * Math.PI * 440 * 2 ** ((pitchAt(index / ENGINE_SAMPLE_RATE) - 69) / 12)) / ENGINE_SAMPLE_RATE;
        return Math.sin(phase);
    });
}

describe('detuneOf', () => {
    it('finds how far a guitar is from concert pitch', () => {
        expect(detuneOf(sung((time) => 45.3 + Math.floor(time)))).toBeCloseTo(0.3, 1);
    });

    it('leaves a recording alone when its pitches agree on no tuning', () => {
        expect(detuneOf(sung((time) => 50.2 + 0.25 * time))).toBe(0);
    });
});
