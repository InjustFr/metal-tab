import { FRET_COUNT, PITCH_COUNT, STRING_COUNT, type Activations } from './contract.ts';

const WIDTHS = {
    onset: STRING_COUNT * FRET_COUNT,
    sustain: STRING_COUNT * FRET_COUNT,
    mute: STRING_COUNT,
    bend: STRING_COUNT,
    pitch: PITCH_COUNT,
} as const;

const NAMES = ['onset', 'sustain', 'mute', 'bend', 'pitch'] as const;

export function emptyActivations(frames: number): Activations {
    return {
        frames,
        onset: new Float32Array(frames * WIDTHS.onset),
        sustain: new Float32Array(frames * WIDTHS.sustain),
        mute: new Float32Array(frames * WIDTHS.mute),
        bend: new Float32Array(frames * WIDTHS.bend),
        pitch: new Float32Array(frames * WIDTHS.pitch),
    };
}

export function copyFrames(source: Activations, from: number, target: Activations, to: number): void {
    const count = Math.min(source.frames - from, target.frames - to);
    NAMES.forEach((name) => {
        const width = WIDTHS[name];
        target[name].set(source[name].subarray(from * width, (from + count) * width), to * width);
    });
}
