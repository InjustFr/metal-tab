import { activateInChunks } from './activate.ts';
import { ENGINE_SAMPLE_RATE, type Coach, type NoteModel } from './contract.ts';
import { expectedNotes } from './expected.ts';
import { listen } from './heard.ts';
import { estimateLatency } from './latency.ts';
import { createLiveTake } from './liveTake.ts';
import { markTake } from './marks.ts';
import { resample } from './resample.ts';

export function createCoach(model: NoteModel): Coach {
    const coach: Coach = {
        async judge(tab, takeSamples, sampleRate, options = {}) {
            const activations = await activateInChunks(model, resample(takeSamples, sampleRate / ENGINE_SAMPLE_RATE), tab.tuning);
            const expected = expectedNotes(tab, options);
            const heard = listen(activations, tab.tuning, model.thresholds);
            return markTake(expected, heard, options.latency ?? estimateLatency(expected, heard.notes));
        },
        listen: (tab, sampleRate, options = {}) =>
            createLiveTake(model, tab, sampleRate, options, (samples) => coach.judge(tab, samples, sampleRate, options)),
    };
    return coach;
}
