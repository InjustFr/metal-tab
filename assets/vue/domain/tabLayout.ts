import type { TabNote } from './engine/contract.ts';

const SLOWEST_SCALE = 120;
const FASTEST_SCALE = 480;
const CROWDED_SHARE = 0.1;
const SAME_MOMENT = 0.005;
const LONGEST_MUTE_GAP = 0.6;

export const LOW_CONFIDENCE = 0.5;

export interface Span {
    readonly start: number;
    readonly end: number;
}

export function pixelsPerSecond(notes: readonly TabNote[], fretWidth: number): number {
    const gaps = notes.slice(1)
        .map((note, at) => note.start - (notes[at]?.start ?? 0))
        .filter((gap) => gap > SAME_MOMENT)
        .sort((a, b) => a - b);
    const crowded = gaps[Math.floor(gaps.length * CROWDED_SHARE)] ?? 1;
    return Math.round(Math.min(FASTEST_SCALE, Math.max(SLOWEST_SCALE, fretWidth / crowded)));
}

export function palmMuteRuns(notes: readonly TabNote[]): Span[] {
    const runs: { start: number; end: number }[] = [];
    let open = false;
    for (const { start, end, palmMuted } of notes) {
        const last = runs.at(-1);
        if (palmMuted && open && last && start - last.end <= LONGEST_MUTE_GAP) last.end = Math.max(last.end, end);
        else if (palmMuted) runs.push({ start, end });
        open = palmMuted;
    }
    return runs;
}

const FRACTIONS = ['', '¼', '½', '¾'];

export function bendLabel(semitones: number): string {
    const quarters = Math.max(1, Math.round(semitones * 2));
    if (quarters === 4) return 'full';
    const whole = Math.floor(quarters / 4);
    return `${whole === 0 ? '' : whole}${FRACTIONS[quarters % 4] ?? ''}`;
}

export function visibleRange(notes: readonly TabNote[], from: number, to: number): [number, number] {
    const first = notes.findIndex(({ end }) => end >= from);
    const last = notes.findLastIndex(({ start }) => start <= to);
    return [first === -1 ? notes.length : first, last];
}

export const noteAt = (notes: readonly TabNote[], string: number, time: number, reach: number): number =>
    notes.findIndex((note) => note.string === string && time >= note.start - reach && time <= Math.max(note.end, note.start + reach));

export const soundingAt = ({ start, end }: Span, time: number): boolean => time >= start && time < end;
