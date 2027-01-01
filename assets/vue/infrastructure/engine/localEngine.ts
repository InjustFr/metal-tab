import { createCoach } from '../../domain/engine/coach.ts';
import type { Coach, NoteModel, Transcriber } from '../../domain/engine/contract.ts';
import { createTranscriber } from '../../domain/engine/transcriber.ts';

export interface Engine {
    readonly transcriber: Transcriber;
    readonly coach: Coach;
}

const ONE_PAINT = 16;

const paint = (): Promise<void> => new Promise((resolve) => { setTimeout(resolve, ONE_PAINT); });

function yielding(model: NoteModel): NoteModel {
    return {
        thresholds: model.thresholds,
        async activate(spectrogram, tuning) {
            await paint();
            return model.activate(spectrogram, tuning);
        },
    };
}

export function createLocalEngine(model: NoteModel): Engine {
    const yieldingModel = yielding(model);
    return { transcriber: createTranscriber(yieldingModel), coach: createCoach(yieldingModel) };
}
