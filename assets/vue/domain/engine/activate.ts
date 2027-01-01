import { copyFrames, emptyActivations } from './activations.ts';
import type { Activations, NoteModel, Progress, Tuning } from './contract.ts';
import { frameCount, peakGain, spectrogramOf } from './spectrogram.ts';

export const CHUNK = 1024;
const EDGE = 64;
const STRIDE = CHUNK - 2 * EDGE;

export async function activateInChunks(
    model: NoteModel, samples: Float32Array, tuning: Tuning, onProgress?: Progress,
): Promise<Activations> {
    const frames = frameCount(samples.length);
    const gain = peakGain(samples);
    const whole = emptyActivations(frames);
    for (let from = 0; from === 0 || from + EDGE < frames; from += STRIDE) {
        const chunk = await model.activate(spectrogramOf(samples, { from, to: Math.min(frames, from + CHUNK), gain }), tuning);
        const kept = from === 0 ? 0 : EDGE;
        copyFrames(chunk, kept, whole, from + kept);
        onProgress?.(Math.min(1, (from + CHUNK) / frames));
    }
    return whole;
}
