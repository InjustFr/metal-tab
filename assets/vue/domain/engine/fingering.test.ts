import { describe, expect, it } from 'vitest';
import type { Candidate } from './candidates.ts';
import { chooseFingering } from './fingering.ts';
import { shareRiffEvidence } from './riffs.ts';
import { STANDARD } from './tunings.ts';

function candidate(frame: number, pitch: number, evidence: readonly number[] = []): Candidate {
    return { frame, endFrame: frame + 10, pitch, confidence: 1, evidence };
}

function shape(candidates: readonly Candidate[], tuning = STANDARD): readonly string[] {
    return chooseFingering(candidates, tuning).placed.map(({ string, fret }) => `${string + 1}:${fret}`);
}

describe('chooseFingering', () => {
    it('plays a power chord on neighbouring strings', () => {
        expect(shape([candidate(0, 45), candidate(1, 52), candidate(1, 57)])).toEqual(['5:0', '4:2', '3:2']);
        expect(shape([candidate(0, 43), candidate(1, 50), candidate(1, 55)])).toEqual(['6:3', '5:5', '4:5']);
    });

    it('bars the three lowest strings in drop D', () => {
        expect(shape([candidate(0, 43), candidate(0, 50), candidate(0, 55)], [64, 59, 55, 50, 45, 38])).toEqual(['6:5', '5:5', '4:5']);
    });

    it('stays where the hand is', () => {
        const scale = [57, 59, 60, 62].map((pitch, index) => candidate(index * 20, pitch, index === 0 ? [0, 0, 0, 0, 1, 0] : []));
        chooseFingering(scale, STANDARD).placed.forEach(({ fret }) => {
            expect(fret).toBeGreaterThanOrEqual(10);
        });
    });

    it('never puts two notes of a chord on one string', () => {
        const strings = chooseFingering([candidate(0, 40), candidate(0, 41), candidate(0, 47)], STANDARD).placed.map(({ string }) => string);
        expect(new Set(strings).size).toBe(strings.length);
    });
});

describe('shareRiffEvidence', () => {
    it('gives a repeated riff the same fingering', () => {
        const pitches = [45, 48, 50, 45, 48, 50, 45, 48, 50, 45, 48, 50, 45, 48, 50, 45, 48, 50];
        const doubtful = pitches.map((pitch, index) =>
            candidate(index * 20, pitch, index === 7 ? [0, 0, 0, 0, 0, 1] : [0, 0, 0, 0, 0.9, 0.1]));
        expect(chooseFingering(shareRiffEvidence(doubtful), STANDARD).placed[7]?.string).toBe(4);
    });
});
