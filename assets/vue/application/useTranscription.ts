import { ref, shallowRef } from 'vue';
import type { Tab, Tuning } from '../domain/engine/contract.ts';
import { readRecording, type Recording } from '../infrastructure/recording.ts';
import { useServices } from './services.ts';

export type TranscriptionProblem = 'unreadable' | 'failed' | 'silent';

export function useTranscription(onTab: (tab: Tab, recording: Recording) => void) {
    const { engine } = useServices();
    const progress = ref<number | null>(null);
    const problem = ref<TranscriptionProblem | null>(null);
    const current = shallowRef<Recording | null>(null);
    const proposed = shallowRef<{ tab: Tab; recording: Recording } | null>(null);
    const untrained = ref(false);

    void engine.usesTrainedModel().then((trained) => { untrained.value = !trained; });

    async function transcribe(recording: Recording, tuning: Tuning | null): Promise<void> {
        progress.value = 0;
        problem.value = null;
        proposed.value = null;
        current.value = recording;
        try {
            const tab = await engine.transcriber.transcribe(recording.samples, recording.sampleRate, tuning ? { tuning } : {}, (share) => { progress.value = share; });
            if (tab.notes.length === 0) problem.value = 'silent';
            else if (tuning) onTab(tab, recording);
            else proposed.value = { tab, recording };
        } catch {
            problem.value = 'failed';
        } finally {
            progress.value = null;
        }
    }

    async function confirmTuning(tuning: Tuning): Promise<void> {
        if (!proposed.value) return;
        const { tab, recording } = proposed.value;
        if (tuning.join() !== tab.tuning.join()) return transcribe(recording, tuning);
        proposed.value = null;
        onTab(tab, recording);
    }

    async function transcribeFile(file: File, tuning: Tuning | null): Promise<void> {
        progress.value = 0;
        const recording = await readRecording(file).catch(() => null);
        if (recording) return transcribe(recording, tuning);
        progress.value = null;
        problem.value = 'unreadable';
    }

    return { progress, problem, current, proposed, untrained, transcribe, transcribeFile, confirmTuning };
}
