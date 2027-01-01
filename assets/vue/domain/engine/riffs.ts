import type { Candidate } from './candidates.ts';
import { chordsOf } from './fingering.ts';

const REACH = 3;

function pitchesOf(chord: readonly Candidate[] | undefined): string {
    return chord?.map(({ pitch }) => pitch).sort((a, b) => a - b).join('+') ?? '';
}

function contextOf(names: readonly string[], index: number): string {
    return Array.from({ length: 2 * REACH + 1 }, (_, offset) => names[index - REACH + offset] ?? '').join(' ');
}

function summed(evidences: readonly (readonly number[])[]): readonly number[] {
    return (evidences[0] ?? []).map((_, string) => evidences.reduce((sum, evidence) => sum + (evidence[string] ?? 0), 0));
}

export function shareRiffEvidence(candidates: readonly Candidate[]): readonly Candidate[] {
    const chords = chordsOf(candidates);
    const names = chords.map(pitchesOf);
    const keyOf = (index: number, { pitch }: Candidate): string => `${contextOf(names, index)}:${pitch}`;
    const evidences = new Map<string, (readonly number[])[]>();
    chords.forEach((chord, index) => chord.forEach((candidate) => {
        const key = keyOf(index, candidate);
        evidences.set(key, [...evidences.get(key) ?? [], candidate.evidence]);
    }));
    return chords.flatMap((chord, index) => chord.map((candidate) =>
        ({ ...candidate, evidence: summed(evidences.get(keyOf(index, candidate)) ?? [candidate.evidence]) })));
}
