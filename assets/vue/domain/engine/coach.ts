import { activateInChunks } from './activate.ts';
import {
    ENGINE_SAMPLE_RATE, type Activations, type Coach, type JudgeOptions, type NoteModel, type Tab, type Take, type Thresholds,
} from './contract.ts';
import { expectedNotes } from './expected.ts';
import { listen } from './heard.ts';
import { judgeHeard } from './judgement.ts';
import { createLiveTake } from './liveTake.ts';
import { resample } from './resample.ts';

export function markActivations(tab: Tab, activations: Activations, thresholds: Thresholds, options: JudgeOptions = {}): Take {
    return judgeHeard(expectedNotes(tab, options), listen(activations, tab.tuning, thresholds), options.latency);
}

export function createCoach(model: NoteModel): Coach {
    const coach: Coach = {
        async judge(tab, takeSamples, sampleRate, options = {}) {
            const activations = await activateInChunks(model, resample(takeSamples, sampleRate / ENGINE_SAMPLE_RATE), tab.tuning);
            return markActivations(tab, activations, model.thresholds, options);
        },
        listen: (tab, sampleRate, options = {}) =>
            createLiveTake(model, tab, sampleRate, options, (samples) => coach.judge(tab, samples, sampleRate, options)),
    };
    return coach;
}
