import { activateInChunks } from './activate.ts';
import { ENGINE_SAMPLE_RATE, type NoteModel, type Tab, type Transcriber } from './contract.ts';
import { decode } from './decode.ts';
import { detectTuning } from './detectTuning.ts';
import { detuneOf } from './detune.ts';
import { resample } from './resample.ts';
import { spectrogramOf } from './spectrogram.ts';
import { STANDARD } from './tunings.ts';

function stretched(tab: Tab, factor: number): Tab {
    return factor === 1 ? tab : { ...tab, notes: tab.notes.map((note) => ({ ...note, start: note.start * factor, end: note.end * factor })) };
}

export function createTranscriber(model: NoteModel): Transcriber {
    return {
        async transcribe(samples, sampleRate, { tuning } = {}, onProgress = () => undefined) {
            const signal = resample(samples, sampleRate / ENGINE_SAMPLE_RATE);
            const correction = 2 ** (-detuneOf(signal) / 12);
            const spectrogram = spectrogramOf(resample(signal, correction));
            const share = tuning ? 1 : 0.5;
            const heard = await activateInChunks(model, spectrogram, tuning ?? STANDARD, (done) => onProgress(done * share));
            const chosen = tuning ?? detectTuning(heard);
            const again = tuning ?? (chosen.join() === STANDARD.join() ? chosen : undefined);
            const activations = again ? heard : await activateInChunks(model, spectrogram, chosen, (done) => onProgress(0.5 + done / 2));
            onProgress(1);
            return stretched(decode(activations, chosen, model.thresholds), correction);
        },
    };
}
