import {
    FRET_COUNT, PITCH_COUNT, STRING_COUNT, type Activations, type NoteModel, type Progress, type Spectrogram, type Tuning,
} from './contract.ts';
import { sliceFrames } from './spectrogram.ts';

const CHUNK = 1024;
const EDGE = 64;
const STRIDE = CHUNK - 2 * EDGE;

interface Part {
    readonly target: Float32Array;
    readonly source: Float32Array;
    readonly width: number;
}

function partsOf(target: Activations, source: Activations): readonly Part[] {
    return [
        { target: target.onset, source: source.onset, width: STRING_COUNT * FRET_COUNT },
        { target: target.sustain, source: source.sustain, width: STRING_COUNT * FRET_COUNT },
        { target: target.mute, source: source.mute, width: STRING_COUNT },
        { target: target.bend, source: source.bend, width: STRING_COUNT },
        { target: target.pitch, source: source.pitch, width: PITCH_COUNT },
    ];
}

function emptyActivations(frames: number): Activations {
    return {
        frames,
        onset: new Float32Array(frames * STRING_COUNT * FRET_COUNT),
        sustain: new Float32Array(frames * STRING_COUNT * FRET_COUNT),
        mute: new Float32Array(frames * STRING_COUNT),
        bend: new Float32Array(frames * STRING_COUNT),
        pitch: new Float32Array(frames * PITCH_COUNT),
    };
}

export async function activateInChunks(
    model: NoteModel, spectrogram: Spectrogram, tuning: Tuning, onProgress?: Progress,
): Promise<Activations> {
    const { frames } = spectrogram;
    const whole = emptyActivations(frames);
    for (let from = 0; from === 0 || from + EDGE < frames; from += STRIDE) {
        const chunk = await model.activate(sliceFrames(spectrogram, from, from + CHUNK), tuning);
        const kept = from === 0 ? 0 : EDGE;
        partsOf(whole, chunk).forEach(({ target, source, width }) =>
            target.set(source.subarray(kept * width, chunk.frames * width), (from + kept) * width));
        onProgress?.(Math.min(1, (from + CHUNK) / frames));
    }
    return whole;
}
