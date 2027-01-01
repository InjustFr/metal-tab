import { ENGINE_SAMPLE_RATE } from './contract.ts';
import { createFft, type Fft } from './fft.ts';
import { frequencyToMidi } from './filterbank.ts';

const SIZE = 16384;
const MOST_WINDOWS = 120;
const LOWEST = 90;
const HIGHEST = 700;
const SMALLEST = 0.12;
const LEAST_AGREEMENT = 0.025;
const LOUD_RANK = 0.95;
const LOUD_REACH = 4;

interface Hearing {
    readonly loudness: number;
    readonly cosine: number;
    readonly sine: number;
    readonly peaks: number;
}

function spectrumAt(samples: Float32Array, start: number, fft: Fft): Float64Array {
    const real = Float64Array.from({ length: SIZE }, (_, index) =>
        (samples[start + index] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * index) / SIZE)));
    const imaginary = new Float64Array(SIZE);
    fft.transform(real, imaginary);
    return Float64Array.from({ length: SIZE / 2 }, (_, bin) => Math.log((real[bin] ?? 0) ** 2 + (imaginary[bin] ?? 0) ** 2 + 1e-12));
}

function peakVectors(spectrum: Float64Array): Hearing {
    const binWidth = ENGINE_SAMPLE_RATE / SIZE;
    const from = Math.ceil(LOWEST / binWidth);
    const to = Math.floor(HIGHEST / binWidth);
    const loudest = spectrum.subarray(from, to).reduce((highest, value) => Math.max(highest, value), -Infinity);
    let cosine = 0;
    let sine = 0;
    let peaks = 0;
    for (let bin = from; bin < to; bin += 1) {
        const [left, middle, right] = [spectrum[bin - 1] ?? 0, spectrum[bin] ?? 0, spectrum[bin + 1] ?? 0];
        if (middle > left && middle >= right && middle > loudest - 6 && middle > -15) {
            const offset = (left - right) / (2 * (left - 2 * middle + right));
            const angle = 2 * Math.PI * frequencyToMidi((bin + offset) * binWidth);
            cosine += Math.cos(angle);
            sine += Math.sin(angle);
            peaks += 1;
        }
    }
    return { loudness: loudest, cosine, sine, peaks };
}

function withoutPauses(windows: readonly Hearing[]): readonly Hearing[] {
    const loudnesses = windows.map(({ loudness }) => loudness).sort((a, b) => a - b);
    const loud = loudnesses[Math.floor(LOUD_RANK * (loudnesses.length - 1))] ?? 0;
    return windows.filter(({ loudness }) => loudness > loud - LOUD_REACH);
}

export function detuneOf(samples: Float32Array): number {
    const fft = createFft(SIZE);
    const stride = Math.max(SIZE, Math.floor(samples.length / MOST_WINDOWS));
    const windows: Hearing[] = [];
    for (let start = 0; start + SIZE / 2 < samples.length; start += stride) {
        windows.push(peakVectors(spectrumAt(samples, start, fft)));
    }
    const notes = withoutPauses(windows);
    const total = (key: keyof Hearing): number => notes.reduce((sum, hearing) => sum + hearing[key], 0);
    const [cosine, sine] = [total('cosine'), total('sine')];
    const semitones = Math.atan2(sine, cosine) / (2 * Math.PI);
    return Math.abs(semitones) < SMALLEST || Math.hypot(cosine, sine) < LEAST_AGREEMENT * total('peaks') ? 0 : semitones;
}
