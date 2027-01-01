import { beliefIn } from './belief.ts';
import {
    FRET_COUNT, LOWEST_PITCH, PITCH_COUNT, STRING_COUNT, type Activations, type Thresholds, type Tuning,
} from './contract.ts';

export interface Candidate {
    readonly frame: number;
    readonly endFrame: number;
    readonly pitch: number;
    readonly confidence: number;
    readonly evidence: readonly number[];
}

const FAINTEST_START = 0.02;
const PEAK_REACH = 3;
const LONGEST_GAP = 3;
const SHORTEST_NOTE = 3;

export function fretIndex(frame: number, string: number, fret: number): number {
    return (frame * STRING_COUNT + string) * FRET_COUNT + fret;
}

function byPitch(values: Float32Array, frames: number, tuning: Tuning): Float32Array {
    const summed = new Float32Array(frames * PITCH_COUNT);
    for (let frame = 0; frame < frames; frame += 1) {
        tuning.forEach((open, string) => {
            for (let fret = 0; open > 0 && fret < FRET_COUNT; fret += 1) {
                const index = frame * PITCH_COUNT + open + fret - LOWEST_PITCH;
                summed[index] = Math.min(1, (summed[index] ?? 0) + (values[fretIndex(frame, string, fret)] ?? 0));
            }
        });
    }
    return summed;
}

function isStart(onsets: Float32Array, frame: number, pitch: number): boolean {
    const value = onsets[frame * PITCH_COUNT + pitch] ?? 0;
    if (value < FAINTEST_START) {
        return false;
    }
    for (let offset = -PEAK_REACH; offset <= PEAK_REACH; offset += 1) {
        const other = frame + offset < 0 ? 0 : onsets[(frame + offset) * PITCH_COUNT + pitch] ?? 0;
        if (other > value || (offset < 0 && other === value)) {
            return false;
        }
    }
    return true;
}

function soundingEnd(sustain: Float32Array, frame: number, pitch: number, limit: number, threshold: number): number {
    let last = frame + SHORTEST_NOTE - 1;
    for (let next = frame; next < limit && next - last <= LONGEST_GAP + 1; next += 1) {
        if ((sustain[next * PITCH_COUNT + pitch] ?? 0) >= threshold) {
            last = Math.max(last, next);
        }
    }
    return Math.min(limit, last + 1);
}

function stringEvidence(onset: Float32Array, frame: number, midi: number, tuning: Tuning): readonly number[] {
    return tuning.map((open, string) => {
        const fret = midi - open;
        if (open === 0 || fret < 0 || fret >= FRET_COUNT) {
            return 0;
        }
        return [-1, 0, 1].reduce((sum, offset) =>
            sum + (frame + offset < 0 ? 0 : onset[fretIndex(frame + offset, string, fret)] ?? 0), 0);
    });
}

export function findCandidates(activations: Activations, tuning: Tuning, thresholds: Thresholds): readonly Candidate[] {
    const { frames, onset, sustain } = activations;
    const onsets = byPitch(onset, frames, tuning);
    const sounding = byPitch(sustain, frames, tuning);
    const candidates: Candidate[] = [];
    for (let pitch = 0; pitch < PITCH_COUNT; pitch += 1) {
        let limit = frames;
        for (let frame = frames - 1; frame >= 0; frame -= 1) {
            const confidence = isStart(onsets, frame, pitch) ? beliefIn(activations, onsets, frame, pitch + LOWEST_PITCH) : 0;
            if (confidence >= thresholds.onset) {
                candidates.push({
                    frame,
                    endFrame: soundingEnd(sounding, frame, pitch, limit, thresholds.sustain),
                    pitch: pitch + LOWEST_PITCH,
                    confidence,
                    evidence: stringEvidence(onset, frame, pitch + LOWEST_PITCH, tuning),
                });
                limit = frame;
            }
        }
    }
    return candidates.sort((a, b) => a.frame - b.frame || a.pitch - b.pitch);
}
