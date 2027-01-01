import type { ExpectedNote } from './expected.ts';
import type { HeardNote } from './heard.ts';

export interface Delay {
    readonly likeliest: number;
    readonly rivals: readonly number[];
}

interface Gap {
    readonly gap: number;
    readonly weight: number;
}

interface Fit {
    readonly lag: number;
    readonly score: number;
}

const EARLIEST = -0.3;
const LATEST = 1.2;
const LONGEST_DEVICE_DELAY = 0.4;
const STEP = 0.01;
const TOLERANCE = 0.03;
const CLOSE = 0.06;
const DELAY_DOUBT = 0.15;
const AS_GOOD = 0.92;
const NEARLY_AS_GOOD = 0.7;

export function isDeviceDelay(delay: number): boolean {
    return delay >= -LONGEST_DEVICE_DELAY && delay <= LONGEST_DEVICE_DELAY;
}

function gapsTo(expected: readonly ExpectedNote[], heard: readonly HeardNote[]): readonly Gap[] {
    return expected.flatMap(({ time, pitch }) => heard
        .filter((note) => note.pitch === pitch && note.time - time >= EARLIEST - CLOSE && note.time - time <= LATEST + CLOSE)
        .map((note) => ({ gap: note.time - time, weight: note.confidence })));
}

function median(values: readonly number[]): number {
    return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}

function fits(gaps: readonly Gap[]): readonly Fit[] {
    const scored = Array.from({ length: Math.round((LATEST - EARLIEST) / STEP) + 1 }, (_, index) => {
        const lag = EARLIEST + index * STEP;
        const score = gaps.reduce((sum, { gap, weight }) => sum + weight * Math.exp(-0.5 * ((gap - lag) / TOLERANCE) ** 2), 0);
        return { lag, score: score * (1 - DELAY_DOUBT * Math.abs(lag)) };
    });
    return scored.filter(({ score }, index) =>
        score > 0 && score >= (scored[index - 1]?.score ?? 0) && score > (scored[index + 1]?.score ?? 0));
}

function bestOf(peaks: readonly Fit[]): number {
    return Math.max(0, ...peaks.map(({ score }) => score));
}

export function estimateDelay(expected: readonly ExpectedNote[], heard: readonly HeardNote[]): Delay {
    const gaps = gapsTo(expected, heard);
    const peaks = fits(gaps);
    const plausible = peaks.filter(({ lag }) => isDeviceDelay(lag));
    const considered = bestOf(plausible) >= NEARLY_AS_GOOD * bestOf(peaks) ? plausible : peaks;
    const chosen = considered.filter(({ score }) => score >= AS_GOOD * bestOf(considered))
        .reduce((nearest, { lag }) => (Math.abs(lag) < Math.abs(nearest) ? lag : nearest), Infinity);
    const refined = (lag: number): number => median(gaps.map(({ gap }) => gap).filter((gap) => Math.abs(gap - lag) <= CLOSE));
    return {
        likeliest: Number.isFinite(chosen) ? refined(chosen) : 0,
        rivals: peaks.filter(({ lag, score }) => score >= NEARLY_AS_GOOD * bestOf(peaks) && Math.abs(lag - chosen) > CLOSE)
            .map(({ lag }) => refined(lag)),
    };
}
