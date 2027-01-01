import { ENGINE_SAMPLE_RATE } from './contract.ts';
import { createFft, type Fft } from './fft.ts';

export interface ListenedNote {
    readonly start: number;
    readonly pitch: number;
    readonly length: number;
    readonly others: readonly number[];
}

export const LATE = 0.01;
const SIZE = 16384;
const EAR_WINDOWS = [2048, 4096, 8192] as const;
const PARTIALS = 40;
const COLUMNS = 28;
const CROWD = EAR_WINDOWS.length * PARTIALS * COLUMNS;
export const IMAGE_SHAPE = [EAR_WINDOWS.length + 1, PARTIALS, COLUMNS] as const;
export const IMAGE_SIZE = CROWD + PARTIALS * COLUMNS;
const TUNED_PARTIALS = 10;
const LEAST_STIFF = 4e-6;
const MOST_STIFF = 2e-3;
const USUAL_STIFF = 6e-5;
const CROWD_HERTZ = 20;
const QUIET = 1e-9;
const SHIFTS = Array.from({ length: 17 }, (_, index) => index * 5 - 40);

const STRETCH = Float64Array.from({ length: PARTIALS * COLUMNS }, (_, index) => {
    const partial = Math.floor(index / COLUMNS) + 1;
    const column = index % COLUMNS;
    const stiffness = column === 0 ? 0 : LEAST_STIFF * (MOST_STIFF / LEAST_STIFF) ** ((column - 1) / (COLUMNS - 2));
    return partial * Math.sqrt(1 + stiffness * partial ** 2);
});

interface Bench {
    readonly fft: Fft;
    readonly real: Float64Array;
    readonly imaginary: Float64Array;
}

let prepared: Bench | null = null;

function preparedBench(): Bench {
    prepared ??= { fft: createFft(SIZE), real: new Float64Array(SIZE), imaginary: new Float64Array(SIZE) };
    return prepared;
}

function frequencyOf(pitch: number): number {
    return 440 * 2 ** ((pitch - 69) / 12);
}

function loadWindowed(target: Float64Array, sound: Float32Array): void {
    target.fill(0);
    const turn = (2 * Math.PI) / Math.max(1, sound.length - 1);
    for (let index = 0; index < sound.length; index += 1) {
        target[index] = (sound[index] ?? 0) * (0.5 - 0.5 * Math.cos(turn * index));
    }
}

function levelsOf(sound: Float32Array): Float64Array {
    const { fft, real, imaginary } = preparedBench();
    loadWindowed(real, sound);
    imaginary.fill(0);
    fft.transform(real, imaginary);
    const levels = new Float64Array(SIZE / 2 + 1);
    let loudest = QUIET;
    for (let bin = 0; bin < levels.length; bin += 1) {
        const magnitude = Math.sqrt((real[bin] ?? 0) ** 2 + (imaginary[bin] ?? 0) ** 2);
        levels[bin] = magnitude;
        loudest = Math.max(loudest, magnitude + QUIET);
    }
    for (let bin = 0; bin < levels.length; bin += 1) {
        levels[bin] = Math.min(1, Math.max(0, 1 + Math.log10((levels[bin] ?? 0) / loudest + QUIET) / 4));
    }
    return levels;
}

function levelAt(levels: Float64Array, bin: number): number {
    const low = Math.floor(bin);
    return bin >= levels.length - 1 ? 0 : (levels[low] ?? 0) * (1 - bin + low) + (levels[low + 1] ?? 0) * (bin - low);
}

function clarity(levels: Float64Array, base: number): number {
    const sums = new Float64Array(COLUMNS);
    STRETCH.subarray(0, TUNED_PARTIALS * COLUMNS).forEach((stretch, index) => {
        sums[index % COLUMNS] = (sums[index % COLUMNS] ?? 0) + levelAt(levels, base * stretch);
    });
    return Math.max(...sums);
}

function fineTuned(levels: Float64Array, base: number): number {
    const bases = SHIFTS.map((cents) => base * 2 ** (cents / 1200));
    const clarities = bases.map((shifted) => clarity(levels, shifted));
    return bases[clarities.indexOf(Math.max(...clarities))] ?? base;
}

function crowding(frequency: number, others: readonly number[]): number {
    return others.reduce((most, other) => {
        const base = frequencyOf(other);
        const partial = Math.max(1, Math.round(frequency / base));
        const gap = frequency - base * partial * Math.sqrt(1 + USUAL_STIFF * partial ** 2);
        return Math.max(most, Math.exp(-((gap / CROWD_HERTZ) ** 2)));
    }, 0);
}

export function imageOf(samples: Float32Array, { start, pitch, length, others }: ListenedNote): Float32Array {
    const first = Math.round((start + LATE) * ENGINE_SAMPLE_RATE);
    const sound = samples.subarray(first, first + Math.floor(length * ENGINE_SAMPLE_RATE));
    const spectra = EAR_WINDOWS.map((window) => levelsOf(sound.subarray(0, window)));
    const base = fineTuned(spectra.at(-1) ?? new Float64Array(0), (frequencyOf(pitch) * SIZE) / ENGINE_SAMPLE_RATE);
    const image = new Float32Array(IMAGE_SIZE);
    STRETCH.forEach((stretch, index) => {
        spectra.forEach((levels, channel) => {
            image[channel * STRETCH.length + index] = levelAt(levels, base * stretch);
        });
        image[CROWD + index] = crowding(frequencyOf(pitch) * stretch, others);
    });
    return image;
}
