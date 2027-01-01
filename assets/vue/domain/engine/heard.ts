import { findCandidates, type Candidate } from './candidates.ts';
import { ENGINE_SAMPLE_RATE, HOP, LOWEST_PITCH, PITCH_COUNT, type Activations, type Thresholds, type Tuning } from './contract.ts';

export const SECONDS_PER_FRAME = HOP / ENGINE_SAMPLE_RATE;

export interface HeardNote {
    readonly time: number;
    readonly end: number;
    readonly pitch: number;
    readonly string: number | null;
    readonly confidence: number;
}

export interface Heard {
    readonly notes: readonly HeardNote[];
    readonly until: number;
    sounding(pitch: number, from: number, to: number): number;
}

const FAINT_SHARE = 0.1;

function likeliestString(evidence: readonly number[]): number | null {
    const best = Math.max(...evidence);
    const total = evidence.reduce((sum, value) => sum + value, 0);
    return best > 0.7 * total && total > 0 ? evidence.indexOf(best) + 1 : null;
}

function heardNote({ frame, endFrame, pitch, confidence, evidence }: Candidate): HeardNote {
    return {
        time: frame * SECONDS_PER_FRAME, end: endFrame * SECONDS_PER_FRAME, pitch, confidence, string: likeliestString(evidence),
    };
}

export function listen(activations: Activations, tuning: Tuning, { onset, sustain }: Thresholds): Heard {
    return {
        notes: findCandidates(activations, tuning, { onset: onset * FAINT_SHARE, sustain }).map(heardNote),
        until: activations.frames * SECONDS_PER_FRAME,
        sounding(pitch, from, to) {
            const first = Math.max(0, Math.round(from / SECONDS_PER_FRAME));
            const last = Math.min(activations.frames - 1, Math.round(to / SECONDS_PER_FRAME));
            let highest = 0;
            for (let frame = first; frame <= last; frame += 1) {
                highest = Math.max(highest, activations.pitch[frame * PITCH_COUNT + pitch - LOWEST_PITCH] ?? 0);
            }
            return highest;
        },
    };
}
