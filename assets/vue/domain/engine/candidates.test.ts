import { describe, expect, it } from 'vitest';
import { emptyActivations } from './activations.ts';
import { findCandidates, fretIndex } from './candidates.ts';
import { LOWEST_PITCH, PITCH_COUNT, STRING_COUNT, type Activations } from './contract.ts';
import { STANDARD } from './tunings.ts';

const LOW_E = 40;
const thresholds = { onset: 0.3, sustain: 0.4 };

function struckAt(onset: number, soundsBefore: number, soundsAfter: number): Activations {
    const activations = emptyActivations(80);
    [0.7, 1, 0.7].forEach((share, offset) => {
        activations.onset[fretIndex(39 + offset, 5, 0)] = onset * share;
    });
    for (let frame = 0; frame < 80; frame += 1) {
        activations.pitch[frame * PITCH_COUNT + LOW_E - LOWEST_PITCH] = frame < 40 ? soundsBefore : soundsAfter;
    }
    return activations;
}

const framesOf = (activations: Activations): readonly number[] =>
    findCandidates(activations, STANDARD, thresholds).map(({ frame }) => frame);

describe('findCandidates', () => {
    it('keeps a soft start when its pitch sounds from there on', () => {
        expect(framesOf(struckAt(0.28, 0, 1))).toEqual([40]);
    });

    it('drops a faint start whose pitch never sounds', () => {
        expect(framesOf(struckAt(0.35, 0, 0))).toEqual([]);
    });

    it('keeps a clear start that stops at once when it is palm-muted', () => {
        const activations = struckAt(0.4, 0, 0);
        activations.mute[42 * STRING_COUNT + 5] = 0.3;
        expect(framesOf(activations)).toEqual([40]);
    });

    it('asks more of a second start while the pitch already sounds', () => {
        expect(framesOf(struckAt(0.24, 1, 1))).toEqual([]);
        expect(framesOf(struckAt(0.9, 1, 1))).toEqual([40]);
    });
});
