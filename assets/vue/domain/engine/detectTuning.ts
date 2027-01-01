import type { Candidate } from './candidates.ts';
import { LOWEST_PITCH, PITCH_COUNT, type Activations, type Tuning } from './contract.ts';
import { chooseFingering } from './fingering.ts';
import { KNOWN_TUNINGS, STANDARD } from './tunings.ts';

const SOUNDING = 0.5;
const SHORTEST = 4;
const MOST_NOTES = 400;
const OCTAVE = 12;
const FIFTH = 7;
const LOWEST_STANDARD = Math.min(...STANDARD);
const LEAST_PROOF_FRAMES = 30;
const LEAST_PROOF_SHARE = 0.014;
const LOWEST_PROOF_SHARE = 0.05;
const UNUSED_SEMITONE = 0.5;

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

function isOctaveGhost({ pitch }: Activations, frame: number, index: number): boolean {
    const sounds = (interval: number): boolean => (pitch[frame * PITCH_COUNT + index + interval] ?? 0) >= SOUNDING / 2;
    return sounds(OCTAVE) && !sounds(FIFTH);
}

function provenFrames(activations: Activations, { frame: start, endFrame, pitch }: Candidate): number {
    const frames = Array.from({ length: endFrame - start }, (_, offset) => start + offset);
    return frames.filter((frame) => !isOctaveGhost(activations, frame, pitch - LOWEST_PITCH)).length;
}

function lowestProvenPitch(activations: Activations, notes: readonly Candidate[]): number {
    const sounding = notes.reduce((sum, { frame, endFrame }) => sum + endFrame - frame, 0);
    const proofs = new Map<number, number>();
    notes.filter(({ pitch }) => pitch < LOWEST_STANDARD).forEach((note) => {
        proofs.set(note.pitch, (proofs.get(note.pitch) ?? 0) + provenFrames(activations, note));
    });
    const proven = [...proofs.values()].reduce((sum, frames) => sum + frames, 0);
    return proven < Math.max(LEAST_PROOF_FRAMES, LEAST_PROOF_SHARE * sounding)
        ? LOWEST_STANDARD
        : Math.min(LOWEST_STANDARD, ...[...proofs].filter(([, frames]) => frames >= LOWEST_PROOF_SHARE * proven).map(([pitch]) => pitch));
}

export function detectTuning(activations: Activations): Tuning {
    const notes = soundingNotes(activations);
    const lowest = lowestProvenPitch(activations, notes);
    if (lowest >= LOWEST_STANDARD) {
        return STANDARD;
    }
    const playable = notes.filter(({ pitch }) => pitch >= lowest).slice(0, MOST_NOTES);
    const costs = KNOWN_TUNINGS.map(({ tuning, rarity }) => {
        const unused = lowest - Math.min(...tuning);
        return {
            tuning,
            cost: unused < 0 ? Infinity : rarity + unused * UNUSED_SEMITONE + chooseFingering(playable, tuning).cost / playable.length,
        };
    });
    const best = costs.reduce((cheapest, other) => (other.cost < cheapest.cost ? other : cheapest));
    return Number.isFinite(best.cost) ? best.tuning : STANDARD;
}
