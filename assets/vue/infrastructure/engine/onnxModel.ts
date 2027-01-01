import { Tensor } from 'onnxruntime-web/wasm';
import {
    BIN_COUNT, WINDOWS, type Activations, type NoteModel, type Spectrogram,
} from '../../domain/engine/contract.ts';
import { openSession, tuningsOf, valuesOf, type ModelFile } from './onnxSession.ts';

const THRESHOLDS = { onset: 0.3, sustain: 0.4 };
const WARM_UP_FRAMES = 16;
const WARM_UP_TUNING = [64, 59, 55, 50, 45, 40];

function featuresOf({ frames, data }: Spectrogram): Tensor {
    return new Tensor('float32', data, [1, WINDOWS.length, frames, BIN_COUNT]);
}

export async function createOnnxModel(file: ModelFile): Promise<NoteModel> {
    const session = await openSession(file);
    const model: NoteModel = {
        thresholds: THRESHOLDS,
        isTrained: true,
        async activate(spectrogram, tuning): Promise<Activations> {
            const outputs = await session.run({ features: featuresOf(spectrogram), tuning: tuningsOf(tuning, 1) });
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
