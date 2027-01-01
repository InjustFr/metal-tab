import type { NoteModel } from '../../domain/engine/contract.ts';
import { createHarmonicModel } from '../../domain/engine/harmonicModel.ts';
import { createOnnxModel } from './onnxModel.ts';

const trainedModel = (): string => new URL('../../../models/strings.onnx', import.meta.url).href;

export async function loadModel(create: typeof createOnnxModel = createOnnxModel): Promise<NoteModel> {
    try {
        return await create(trainedModel());
    } catch {
        return createHarmonicModel();
    }
}
