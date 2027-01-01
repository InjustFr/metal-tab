import type { ExpectedNote } from './expected.ts';
import type { HeardNote } from './heard.ts';

const EARLIEST = -0.15;
const LATEST = 0.6;
const STEP = 0.01;
const TOLERANCE = 0.03;
const CLOSE = 0.06;
const DELAY_DOUBT = 0.15;

function gapsTo(expected: readonly ExpectedNote[], heard: readonly HeardNote[]): readonly { readonly gap: number; readonly weight: number }[] {
    return expected.flatMap(({ time, pitch }) => heard
        .filter((note) => note.pitch === pitch && note.time - time >= EARLIEST - CLOSE && note.time - time <= LATEST + CLOSE)
        .map((note) => ({ gap: note.time - time, weight: note.confidence })));
}

function median(values: readonly number[]): number {
    return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}

export function estimateLatency(expected: readonly ExpectedNote[], heard: readonly HeardNote[]): number {
    const gaps = gapsTo(expected, heard);
    const lags = Array.from({ length: Math.round((LATEST - EARLIEST) / STEP) + 1 }, (_, index) => EARLIEST + index * STEP);
    const scored = lags.map((lag) => ({
        lag,
        score: gaps.reduce((sum, { gap, weight }) => sum + weight * Math.exp(-0.5 * ((gap - lag) / TOLERANCE) ** 2), 0)
            * (1 - DELAY_DOUBT * Math.abs(lag)),
    }));
    const best = scored.reduce((first, other) => (other.score > first.score ? other : first), { lag: 0, score: 0 });
    return median(gaps.map(({ gap }) => gap).filter((gap) => Math.abs(gap - best.lag) <= CLOSE));
}
