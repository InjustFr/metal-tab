import { wavBlob } from './wav.ts';

export interface Recording {
    readonly name: string;
    readonly sound: Blob;
    readonly samples: Float32Array;
    readonly sampleRate: number;
    readonly duration: number;
}

const DECODING_RATE = 44100;

function mixed(buffer: AudioBuffer): Float32Array {
    const samples = new Float32Array(buffer.length);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const data = buffer.getChannelData(channel);
        for (let at = 0; at < samples.length; at++) samples[at] = (samples[at] ?? 0) + (data[at] ?? 0) / buffer.numberOfChannels;
    }
    return samples;
}

const withoutExtension = (name: string): string => name.replace(/\.[a-z0-9]{2,5}$/i, '');

export async function readRecording(file: File): Promise<Recording> {
    const buffer = await new OfflineAudioContext(1, 1, DECODING_RATE).decodeAudioData(await file.arrayBuffer());
    return { name: withoutExtension(file.name), sound: file, samples: mixed(buffer), sampleRate: buffer.sampleRate, duration: buffer.duration };
}

export const fromSamples = (name: string, samples: Float32Array, sampleRate: number): Recording =>
    ({ name, sound: wavBlob(samples, sampleRate), samples, sampleRate, duration: samples.length / sampleRate });
