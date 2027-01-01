import { BIN_COUNT, HOP, WINDOWS, type Spectrogram } from './contract.ts';
import { createFft, type Fft } from './fft.ts';
import { createFilterbank, type Band } from './filterbank.ts';

interface Channel {
    readonly fft: Fft;
    readonly window: Float64Array;
    readonly bands: readonly Band[];
    readonly real: Float64Array;
    readonly imaginary: Float64Array;
}

interface FrameRange {
    readonly from?: number;
    readonly to?: number;
    readonly gain?: number;
}

const channels: Channel[] = [];

function createChannel(size: number): Channel {
    return {
        fft: createFft(size),
        window: Float64Array.from({ length: size }, (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size)),
        bands: createFilterbank(size),
        real: new Float64Array(size),
        imaginary: new Float64Array(size),
    };
}

function preparedChannels(): readonly Channel[] {
    if (channels.length === 0) {
        channels.push(...WINDOWS.map(createChannel));
    }
    return channels;
}

export function frameCount(sampleCount: number): number {
    return 1 + Math.floor(sampleCount / HOP);
}

export function peakGain(samples: Float32Array): number {
    let peak = 0;
    for (const sample of samples) {
        peak = Math.max(peak, Math.abs(sample));
    }
    return peak === 0 ? 1 : 1 / peak;
}

function load(target: Float64Array, channel: Channel, samples: Float32Array, frame: number, gain: number): void {
    const start = frame * HOP - channel.fft.size / 2;
    for (let index = 0; index < target.length; index += 1) {
        target[index] = (samples[start + index] ?? 0) * (channel.window[index] ?? 0) * gain;
    }
}

function splitMagnitudes(channel: Channel): readonly Float64Array[] {
    const { real, imaginary, fft: { size } } = channel;
    const first = new Float64Array(size / 2 + 1);
    const second = new Float64Array(size / 2 + 1);
    const scale = 2 / size;
    for (let bin = 0; bin <= size / 2; bin += 1) {
        const mirror = (size - bin) % size;
        const a = real[bin] ?? 0;
        const b = imaginary[bin] ?? 0;
        const c = real[mirror] ?? 0;
        const d = imaginary[mirror] ?? 0;
        first[bin] = scale * Math.sqrt((a + c) ** 2 + (b - d) ** 2);
        second[bin] = scale * Math.sqrt((b + d) ** 2 + (c - a) ** 2);
    }
    return [first, second];
}

function level(band: Band, magnitudes: Float64Array): number {
    let sum = 0;
    for (let offset = 0; offset < band.weights.length; offset += 1) {
        sum += (band.weights[offset] ?? 0) * (magnitudes[band.first + offset] ?? 0);
    }
    return Math.min(1, Math.max(0, 1 + Math.log10(Math.max(sum, 1e-8)) / 4));
}

export function spectrogramOf(samples: Float32Array, range: FrameRange = {}): Spectrogram {
    const { from = 0, to = frameCount(samples.length), gain = peakGain(samples) } = range;
    const frames = Math.max(0, to - from);
    const data = new Float32Array(WINDOWS.length * frames * BIN_COUNT);
    preparedChannels().forEach((channel, channelIndex) => {
        for (let frame = 0; frame < frames; frame += 2) {
            load(channel.real, channel, samples, from + frame, gain);
            load(channel.imaginary, channel, samples, from + frame + 1, gain);
            channel.fft.transform(channel.real, channel.imaginary);
            splitMagnitudes(channel).slice(0, frames - frame).forEach((magnitudes, second) => {
                const row = (channelIndex * frames + frame + second) * BIN_COUNT;
                channel.bands.forEach((band, bin) => {
                    data[row + bin] = level(band, magnitudes);
                });
            });
        }
    });
    return { frames, data };
}

export function sliceFrames(spectrogram: Spectrogram, from: number, to: number): Spectrogram {
    const { frames, data } = spectrogram;
    const end = Math.min(to, frames);
    const length = end - from;
    const sliced = new Float32Array(WINDOWS.length * length * BIN_COUNT);
    WINDOWS.forEach((_, channel) => {
        const row = channel * frames;
        sliced.set(data.subarray((row + from) * BIN_COUNT, (row + end) * BIN_COUNT), channel * length * BIN_COUNT);
    });
    return { frames: length, data: sliced };
}
