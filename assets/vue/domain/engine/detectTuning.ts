import type { Candidate } from './candidates.ts';
import { LOWEST_PITCH, PITCH_COUNT, type Activations, type Tuning } from './contract.ts';
import { chooseFingering } from './fingering.ts';
import { KNOWN_TUNINGS, STANDARD } from './tunings.ts';

const SOUNDING = 0.5;
const SHORTEST = 4;
const MOST_NOTES = 400;
const OPEN_LOW_STRING = 2;
const HIGHEST_OPENING = 76;

function soundingNotes({ frames, pitch }: Activations): readonly Candidate[] {
    const notes: Candidate[] = [];
    for (let index = 0; index < PITCH_COUNT; index += 1) {
        let start = -1;
        for (let frame = 0; frame <= frames; frame += 1) {
            const sounds = frame < frames && (pitch[frame * PITCH_COUNT + index] ?? 0) >= SOUNDING;
            if (sounds && start < 0) {
                start = frame;
            } else if (!sounds && start >= 0) {
                if (frame - start >= SHORTEST) {
                    notes.push({ frame: start, endFrame: frame, pitch: index + LOWEST_PITCH, confidence: 1, evidence: [] });
                }
                start = -1;
            }
        }
    }
    return notes.sort((a, b) => a.frame - b.frame);
}

function lowOpeningShare(notes: readonly Candidate[], tuning: Tuning): number {
    const lowest = Math.min(...tuning);
    const duration = (chosen: readonly Candidate[]): number => chosen.reduce((sum, { frame, endFrame }) => sum + endFrame - frame, 0);
    return duration(notes.filter(({ pitch }) => pitch === lowest)) / Math.max(1, duration(notes.filter(({ pitch }) => pitch < HIGHEST_OPENING)));
}

export function detectTuning(activations: Activations): Tuning {
    const notes = soundingNotes(activations).slice(0, MOST_NOTES);
    if (notes.length === 0) {
        return STANDARD;
    }
    const costs = KNOWN_TUNINGS.map(({ tuning, rarity }) => ({
        tuning,
        cost: rarity * 0.5 + chooseFingering(notes, tuning).cost / notes.length - OPEN_LOW_STRING * lowOpeningShare(notes, tuning),
    }));
    return costs.reduce((best, other) => (other.cost < best.cost ? other : best)).tuning;
}
