import type { Candidate } from './candidates.ts';
import { FRET_COUNT, type Tuning } from './contract.ts';

export interface Placed {
    readonly candidate: Candidate;
    readonly string: number;
    readonly fret: number;
}

interface Hand {
    readonly placed: readonly Placed[];
    readonly cost: number;
    readonly lowest: number | null;
    readonly highest: number | null;
}

interface Step {
    readonly hand: Hand;
    readonly cost: number;
    readonly position: number;
    readonly previous: Step | null;
}

const CHORD_REACH = 3;
const WIDEST_HAND = 4;
const REACHED_FRETS = 3;
const BEAM = 24;
const OMITTED = 6;
const DOUBT = 0.03;
const USUAL_FRET = 6;
const USUAL_FRET_PULL = 0.05;
const MOVED_FRET = 0.3;
const OPEN_STRING = 0.3;
const OPEN_STRING_PER_FRET = 0.04;

export function chordsOf(candidates: readonly Candidate[]): readonly (readonly Candidate[])[] {
    const chords: Candidate[][] = [];
    candidates.forEach((candidate) => {
        const chord = chords.at(-1);
        const first = chord?.[0];
        if (chord && first && candidate.frame - first.frame <= CHORD_REACH && chord.every(({ pitch }) => pitch !== candidate.pitch)) {
            chord.push(candidate);
        } else {
            chords.push([candidate]);
        }
    });
    return chords;
}

function spanCost(frets: readonly number[]): number {
    const span = Math.max(...frets) - Math.min(...frets);
    return span <= 2 ? 0 : (span - 2) * 0.3 + (span > WIDEST_HAND ? (span - WIDEST_HAND) * 2 : 0);
}

function skippedStrings(placed: readonly Placed[]): number {
    const strings = placed.map(({ string }) => string);
    return placed.length < 2 ? 0 : Math.max(...strings) - Math.min(...strings) + 1 - placed.length;
}

function completed(placed: readonly Placed[], evidenceCost: number): Hand {
    const fretted = placed.map(({ fret }) => fret).filter((fret) => fret > 0);
    const stretch = fretted.length === 0 ? 0 : spanCost(fretted);
    const height = fretted.reduce((sum, fret) => sum + Math.abs(fret - USUAL_FRET), 0) * USUAL_FRET_PULL;
    return {
        placed,
        cost: evidenceCost + stretch + height + skippedStrings(placed) * 0.4,
        lowest: fretted.length === 0 ? null : Math.min(...fretted),
        highest: fretted.length === 0 ? null : Math.max(...fretted),
    };
}

function placements(candidate: Candidate, tuning: Tuning): readonly (Placed & { readonly cost: number })[] {
    const total = candidate.evidence.reduce((sum, value) => sum + value, 0);
    return tuning.flatMap((open, string) => {
        const fret = candidate.pitch - open;
        const share = total === 0 ? 1 : (candidate.evidence[string] ?? 0) / total;
        return open > 0 && fret >= 0 && fret < FRET_COUNT ? [{ candidate, string, fret, cost: -Math.log(share + DOUBT) }] : [];
    });
}

export function handsFor(chord: readonly Candidate[], tuning: Tuning): readonly Hand[] {
    let partial: readonly { readonly placed: readonly Placed[]; readonly cost: number }[] = [{ placed: [], cost: 0 }];
    chord.forEach((candidate) => {
        const choices = placements(candidate, tuning);
        partial = partial.flatMap((hand) => [
            { placed: hand.placed, cost: hand.cost + OMITTED * candidate.confidence },
            ...choices.filter(({ string }) => hand.placed.every((other) => other.string !== string))
                .map(({ cost, ...placed }) => ({ placed: [...hand.placed, placed], cost: hand.cost + cost })),
        ]).sort((a, b) => a.cost - b.cost).slice(0, BEAM * 8);
    });
    return partial.map(({ placed, cost }) => completed(placed, cost)).sort((a, b) => a.cost - b.cost).slice(0, BEAM);
}

function positionAfter({ lowest, highest }: Hand, position: number): number {
    return lowest === null || highest === null ? position : Math.min(lowest, Math.max(position, highest - REACHED_FRETS));
}

function moveCost(from: number, to: number): number {
    return Math.abs(to - from) * MOVED_FRET;
}

function openCost({ placed }: Hand, position: number, lowestString: number): number {
    return placed.filter(({ string, fret }) => fret === 0 && string !== lowestString).length * (OPEN_STRING + position * OPEN_STRING_PER_FRET);
}

function bestStep(hand: Hand, beam: readonly Step[], lowestString: number): Step {
    const first: Step = { hand, cost: beam.length === 0 ? hand.cost : Infinity, position: hand.lowest ?? 1, previous: null };
    return beam.reduce<Step>((best, previous) => {
        const position = positionAfter(hand, previous.position);
        const cost = previous.cost + hand.cost + moveCost(previous.position, position) + openCost(hand, position, lowestString);
        return cost < best.cost ? { hand, cost, position, previous } : best;
    }, first);
}

export function chooseFingering(candidates: readonly Candidate[], tuning: Tuning): { readonly placed: readonly Placed[]; readonly cost: number } {
    let beam: readonly Step[] = [];
    chordsOf(candidates).forEach((chord) => {
        beam = handsFor(chord, tuning).map((hand) => bestStep(hand, beam, tuning.length - 1));
    });
    const last = beam.reduce<Step | null>((best, step) => (best === null || step.cost < best.cost ? step : best), null);
    const chords: (readonly Placed[])[] = [];
    for (let step = last; step !== null; step = step.previous) {
        chords.push(step.hand.placed);
    }
    return { placed: chords.reverse().flat(), cost: last?.cost ?? 0 };
}
