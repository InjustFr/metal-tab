import { describe, expect, it } from 'vitest';
import { ENGINE_SAMPLE_RATE } from './contract.ts';
import { detuneOf } from './detune.ts';

const SECONDS = 12;

function sung(pitchAt: (time: number) => number): Float32Array {
    let phase = 0;
    return Float32Array.from({ length: SECONDS * ENGINE_SAMPLE_RATE }, (_, index) => {
        phase += (2 * Math.PI * 440 * 2 ** ((pitchAt(index / ENGINE_SAMPLE_RATE) - 69) / 12)) / ENGINE_SAMPLE_RATE;
        return Math.sin(phase);
    });
}

function withHum(notes: Float32Array): Float32Array {
    return Float32Array.from({ length: notes.length * 2 }, (_, index) => {
        const time = index / ENGINE_SAMPLE_RATE;
        const hum = [120, 180, 240, 300, 420, 480].reduce((sum, hertz) => sum + Math.sin(2 * Math.PI * hertz * time), 0);
        return (notes[index] ?? 0) + 0.02 * hum;
    });
}

describe('detuneOf', () => {
    it('finds how far a guitar is from concert pitch', () => {
        expect(detuneOf(sung((time) => 45.3 + Math.floor(time)))).toBeCloseTo(0.3, 1);
    });

    it('listens to the notes, not to the hum of the amplifier between them', () => {
        expect(detuneOf(withHum(sung((time) => 45 + Math.floor(time))))).toBe(0);
        expect(detuneOf(withHum(sung((time) => 45.3 + Math.floor(time))))).toBeCloseTo(0.3, 1);
    });

    it('is not led by one loud pop', () => {
        const popped = sung((time) => 45.3 + Math.floor(time));
        popped[5 * ENGINE_SAMPLE_RATE] = 300000;
        expect(detuneOf(popped)).toBeCloseTo(0.3, 1);
    });

    it('leaves a recording alone when its pitches agree on no tuning', () => {
        expect(detuneOf(sung((time) => 50.2 + 0.25 * time))).toBe(0);
    });
});
