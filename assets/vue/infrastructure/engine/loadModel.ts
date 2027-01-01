import type { NoteModel } from '../../domain/engine/contract.ts';
import { createHarmonicModel } from '../../domain/engine/harmonicModel.ts';

export function loadModel(): Promise<NoteModel> {
    return Promise.resolve(createHarmonicModel());
}
