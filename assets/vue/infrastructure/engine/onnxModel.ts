import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import {
    BIN_COUNT, WINDOWS, type Activations, type NoteModel, type Spectrogram, type Tuning,
} from '../../domain/engine/contract.ts';

const THRESHOLDS = { onset: 0.3, sustain: 0.4 };
const WARM_UP_FRAMES = 16;
const WARM_UP_TUNING = [64, 59, 55, 50, 45, 40];

function featuresOf({ frames, data }: Spectrogram): Tensor {
    return new Tensor('float32', data, [1, WINDOWS.length, frames, BIN_COUNT]);
}

function tuningOf(tuning: Tuning): Tensor {
    const pitches = BigInt64Array.from({ length: 8 }, (_, string) => BigInt(tuning[string] ?? 0));
    return new Tensor('int64', pitches, [1, 8]);
}

function valuesOf(outputs: InferenceSession.OnnxValueMapType, name: string): Float32Array {
    const values = outputs[name]?.data;
    if (!(values instanceof Float32Array)) {
        throw new TypeError(`The model gives no ${name}`);
    }
    return values;
}

export async function createOnnxModel(file: string | Uint8Array): Promise<NoteModel> {
    env.wasm.numThreads = 1;
    const options: InferenceSession.SessionOptions = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    const session = typeof file === 'string'
        ? await InferenceSession.create(file, options)
        : await InferenceSession.create(file, options);
    const model: NoteModel = {
        thresholds: THRESHOLDS,
        isTrained: true,
        async activate(spectrogram, tuning): Promise<Activations> {
            const outputs = await session.run({ features: featuresOf(spectrogram), tuning: tuningOf(tuning) });
            return {
                frames: spectrogram.frames,
                onset: valuesOf(outputs, 'onset'),
                sustain: valuesOf(outputs, 'sustain'),
                mute: valuesOf(outputs, 'mute'),
                bend: valuesOf(outputs, 'bend'),
                pitch: valuesOf(outputs, 'pitch'),
            };
        },
    };
    const silence = new Float32Array(WINDOWS.length * WARM_UP_FRAMES * BIN_COUNT);
    await model.activate({ frames: WARM_UP_FRAMES, data: silence }, WARM_UP_TUNING);
    return model;
}
