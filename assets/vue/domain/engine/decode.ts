import { findCandidates } from './candidates.ts';
import {
    ENGINE_SAMPLE_RATE, HOP, STRING_COUNT, type Activations, type Tab, type TabNote, type Thresholds, type Tuning,
} from './contract.ts';
import { chooseFingering, type Placed } from './fingering.ts';
import { shareRiffEvidence } from './riffs.ts';

const SECONDS_PER_FRAME = HOP / ENGINE_SAMPLE_RATE;
const MUTED = 0.5;
const SMALLEST_BEND = 0.3;

function overNote(values: Float32Array, { candidate, string }: Placed, endFrame: number): readonly number[] {
    return Array.from({ length: endFrame - candidate.frame }, (_, offset) =>
        values[(candidate.frame + offset) * STRING_COUNT + string] ?? 0);
}

function noteOf(placed: Placed, endFrame: number, { mute, bend }: Activations): TabNote {
    const mutes = overNote(mute, placed, endFrame);
    const highest = Math.max(0, ...overNote(bend, placed, endFrame));
    return {
        start: placed.candidate.frame * SECONDS_PER_FRAME,
        end: endFrame * SECONDS_PER_FRAME,
        string: placed.string + 1,
        fret: placed.fret,
        palmMuted: mutes.reduce((sum, value) => sum + value, 0) / mutes.length >= MUTED,
        bend: highest < SMALLEST_BEND ? 0 : highest,
        confidence: Math.min(1, placed.candidate.confidence),
    };
}

function withoutOverlaps(placed: readonly Placed[], activations: Activations): readonly TabNote[] {
    const nextStart = new Map<number, number>();
    return [...placed].sort((a, b) => b.candidate.frame - a.candidate.frame).flatMap((note) => {
        const limit = nextStart.get(note.string) ?? Infinity;
        nextStart.set(note.string, note.candidate.frame);
        const endFrame = Math.min(limit, note.candidate.endFrame);
        return endFrame > note.candidate.frame ? [noteOf(note, endFrame, activations)] : [];
    }).reverse();
}

export function decode(activations: Activations, tuning: Tuning, thresholds: Thresholds): Tab {
    const candidates = shareRiffEvidence(findCandidates(activations, tuning, thresholds));
    return { tuning, notes: withoutOverlaps(chooseFingering(candidates, tuning).placed, activations) };
}
