import type { NoteModel } from '../../domain/engine/contract.ts';
import { createHarmonicModel } from '../../domain/engine/harmonicModel.ts';
import { createOnnxEar } from './onnxEar.ts';
import { createOnnxModel } from './onnxModel.ts';

const trainedModel = (): string => new URL('../../../models/strings.onnx', import.meta.url).href;
const trainedEar = (): string => new URL('../../../models/ear.onnx', import.meta.url).href;

async function withEar(model: NoteModel, createEar: typeof createOnnxEar): Promise<NoteModel> {
    try {
        return { ...model, hearStrings: await createEar(trainedEar()) };
    } catch {
        return model;
    }
}

export async function loadModel(create: typeof createOnnxModel = createOnnxModel, createEar: typeof createOnnxEar = createOnnxEar): Promise<NoteModel> {
    try {
        return await withEar(await create(trainedModel()), createEar);
    } catch {
        return createHarmonicModel();
    }
}
