import { ENGINE_SAMPLE_RATE } from './contract.ts';
import { createFft, type Fft } from './fft.ts';
import { frequencyToMidi } from './filterbank.ts';

const SIZE = 16384;
const MOST_WINDOWS = 120;
const LOWEST = 90;
const HIGHEST = 700;
const SMALLEST = 0.12;
const LEAST_AGREEMENT = 0.025;

function spectrumAt(samples: Float32Array, start: number, fft: Fft): Float64Array {
    const real = Float64Array.from({ length: SIZE }, (_, index) =>
        (samples[start + index] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * index) / SIZE)));
    const imaginary = new Float64Array(SIZE);
    fft.transform(real, imaginary);
    return Float64Array.from({ length: SIZE / 2 }, (_, bin) => Math.log((real[bin] ?? 0) ** 2 + (imaginary[bin] ?? 0) ** 2 + 1e-12));
}

function peakVectors(spectrum: Float64Array): readonly [number, number, number] {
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
    return [cosine, sine, peaks];
}

export function detuneOf(samples: Float32Array): number {
    const fft = createFft(SIZE);
    const stride = Math.max(SIZE, Math.floor(samples.length / MOST_WINDOWS));
    let cosine = 0;
    let sine = 0;
    let peaks = 0;
    for (let start = 0; start + SIZE / 2 < samples.length; start += stride) {
        const [x, y, found] = peakVectors(spectrumAt(samples, start, fft));
        cosine += x;
        sine += y;
        peaks += found;
    }
    const semitones = Math.atan2(sine, cosine) / (2 * Math.PI);
    return Math.abs(semitones) < SMALLEST || Math.hypot(cosine, sine) < LEAST_AGREEMENT * peaks ? 0 : semitones;
}
