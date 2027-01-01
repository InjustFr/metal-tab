import { BIN_COUNT, BINS_PER_SEMITONE, ENGINE_SAMPLE_RATE, LOWEST_PITCH } from './contract.ts';

export interface Band {
    readonly first: number;
    readonly weights: Float64Array;
}

export function midiToFrequency(midi: number): number {
    return 440 * 2 ** ((midi - 69) / 12);
}

export function frequencyToMidi(frequency: number): number {
    return 69 + 12 * Math.log2(frequency / 440);
}

function band(index: number, windowSize: number): Band {
    const binWidth = ENGINE_SAMPLE_RATE / windowSize;
    const center = midiToFrequency(LOWEST_PITCH + index / BINS_PER_SEMITONE);
    const halfWidth = Math.max(center * (2 ** (1 / (12 * BINS_PER_SEMITONE)) - 1), binWidth);
    const first = Math.max(0, Math.ceil((center - halfWidth) / binWidth));
    const last = Math.min(windowSize / 2, Math.floor((center + halfWidth) / binWidth));
    const raw = Array.from({ length: last - first + 1 }, (_, offset) =>
        Math.max(0, 1 - Math.abs((first + offset) * binWidth - center) / halfWidth));
    const total = raw.reduce((sum, weight) => sum + weight, 0);
    return { first, weights: Float64Array.from(raw, (weight) => weight / total) };
}

export function createFilterbank(windowSize: number): readonly Band[] {
    return Array.from({ length: BIN_COUNT }, (_, index) => band(index, windowSize));
}
