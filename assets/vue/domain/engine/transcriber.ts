import { activateInChunks } from './activate.ts';
import { findCandidates } from './candidates.ts';
import { ENGINE_SAMPLE_RATE, type Activations, type NoteModel, type Tab, type Transcriber, type Tuning } from './contract.ts';
import { decode } from './decode.ts';
import { detectTuning } from './detectTuning.ts';
import { detuneOf } from './detune.ts';
import { withHeardStrings } from './ear.ts';
import { resample } from './resample.ts';
import { shareRiffEvidence } from './riffs.ts';
import { STANDARD } from './tunings.ts';

function stretched(tab: Tab, factor: number): Tab {
    return factor === 1 ? tab : { ...tab, notes: tab.notes.map((note) => ({ ...note, start: note.start * factor, end: note.end * factor })) };
}

export async function writeTab(model: NoteModel, samples: Float32Array, activations: Activations, tuning: Tuning): Promise<Tab> {
    const found = findCandidates(activations, tuning, model.thresholds);
    const notes = model.hearStrings ? await withHeardStrings(found, samples, tuning, model.hearStrings) : shareRiffEvidence(found);
    return decode(notes, activations, tuning);
}

export function createTranscriber(model: NoteModel): Transcriber {
    return {
        async transcribe(samples, sampleRate, { tuning } = {}, onProgress = () => undefined) {
            const signal = resample(samples, sampleRate / ENGINE_SAMPLE_RATE);
            const correction = 2 ** (-detuneOf(signal) / 12);
            const tuned = resample(signal, correction);
            const share = tuning ? 1 : 0.5;
            const heard = await activateInChunks(model, tuned, tuning ?? STANDARD, (done) => onProgress(done * share));
            const chosen = tuning ?? detectTuning(heard);
            const alreadyHeard = chosen.join() === (tuning ?? STANDARD).join();
            const activations = alreadyHeard ? heard : await activateInChunks(model, tuned, chosen, (done) => onProgress(0.5 + done / 2));
            const tab = await writeTab(model, tuned, activations, chosen);
            onProgress(1);
            return stretched(tab, correction);
        },
    };
}
