import { describe, expect, it } from 'vitest';
import { emptyActivations } from './activations.ts';
import { LOWEST_PITCH, PITCH_COUNT, type Activations, type Tuning } from './contract.ts';
import { detectTuning } from './detectTuning.ts';
import { STANDARD } from './tunings.ts';

const NOTE_FRAMES = 20;

function sounding(chords: readonly (readonly number[])[]): Activations {
    const activations = emptyActivations(chords.length * NOTE_FRAMES);
    chords.forEach((chord, index) => chord.forEach((pitch) => {
        for (let frame = index * NOTE_FRAMES; frame < (index + 1) * NOTE_FRAMES - 4; frame += 1) {
            activations.pitch[frame * PITCH_COUNT + pitch - LOWEST_PITCH] = 0.9;
        }
    }));
    return activations;
}

const riff = [[40], [40], [43], [45], [47], [52], [55], [40]];

function lowered(semitones: number): Tuning {
    return STANDARD.map((open) => open - semitones);
}

describe('detectTuning', () => {
    it('prefers a standard guitar when nothing sounds below it', () => {
        expect(detectTuning(sounding(riff))).toEqual(STANDARD);
        expect(detectTuning(sounding([]))).toEqual(STANDARD);
    });

    it('does not take octave ghosts under the notes for a lower string', () => {
        expect(detectTuning(sounding(riff.map(([pitch = 0]) => [pitch - 12, pitch])))).toEqual(STANDARD);
    });

    it('does not take one short low sound among many notes for a lower string', () => {
        expect(detectTuning(sounding([...riff, ...riff, [30]]))).toEqual(STANDARD);
    });

    it('hears a guitar tuned half a step down', () => {
        expect(detectTuning(sounding([[39], [39], [42], [44], [46], [39, 46, 51], [49], [39]]))).toEqual(lowered(1));
    });

    it('hears a dropped string from one-finger power chords', () => {
        const dropped = [38, 45, 50];
        const moved = (by: number): readonly number[] => dropped.map((pitch) => pitch + by);
        expect(detectTuning(sounding([dropped, moved(3), moved(5), dropped, moved(7), moved(8), dropped]))).toEqual([64, 59, 55, 50, 45, 38]);
    });

    it('follows the lowest of several notes under the standard range', () => {
        expect(detectTuning(sounding([...riff, ...riff, ...riff, ...riff, [36], [38], [38], [38]]))).toContain(36);
    });

    it('takes a low string that is played only now and then', () => {
        const low = [[36], ...Array.from({ length: 12 }, () => [38])];
        expect(detectTuning(sounding([...riff, ...riff, ...low]))).toContain(36);
    });

    it('does not take a few stray low notes in a long piece for a lower string', () => {
        const piece = Array.from({ length: 30 }, () => riff).flat();
        expect(detectTuning(sounding([...piece, [39], [39], [39]]))).toEqual(STANDARD);
    });

    it('takes a low string that sounds for a small part of the piece', () => {
        const piece = Array.from({ length: 24 }, () => riff).flat();
        expect(detectTuning(sounding([...piece, [38, 45, 50], [38, 45, 50], [38, 45, 50]]))).toContain(38);
    });

    it('hears an eight-string guitar', () => {
        expect(detectTuning(sounding([[30], [30], [31], [33], [30, 37, 42], [59], [64], [67], [30]]))).toHaveLength(8);
    });
});
