import { copyFrames, emptyActivations } from './activations.ts';
import { ENGINE_SAMPLE_RATE, HOP, type Activations, type NoteModel, type Tuning } from './contract.ts';
import { resampleRange } from './resample.ts';
import type { SampleStore } from './sampleStore.ts';
import { frameCount, spectrogramOf } from './spectrogram.ts';

export interface LiveHearing {
    readonly firstFrame: number;
    readonly activations: Activations;
    hearMore(): Promise<boolean>;
}

const REMEMBERED = 1024;
const CONTEXT = 64;
const UNSETTLED = 20;
const LEAST_NEW = 16;
const MOST_NEW = 512;
const LONGEST_HALF_WINDOW = 16;

export function createLiveHearing(model: NoteModel, tuning: Tuning, store: SampleStore, sampleRate: number): LiveHearing {
    const step = sampleRate / ENGINE_SAMPLE_RATE;
    let firstFrame = 0;
    let activations = emptyActivations(0);

    function remember(fresh: Activations, skipped: number, settled: number): void {
        const end = settled + fresh.frames - skipped;
        const start = Math.max(firstFrame, end - REMEMBERED);
        const joined = emptyActivations(end - start);
        copyFrames(activations, start - firstFrame, joined, 0);
        copyFrames(fresh, skipped, joined, settled - start);
        firstFrame = start;
        activations = joined;
    }

    return {
        get firstFrame() {
            return firstFrame;
        },
        get activations() {
            return activations;
        },
        async hearMore() {
            const heardUntil = firstFrame + activations.frames;
            const length = Math.floor(store.samples.length / step);
            const frames = Math.min(frameCount(length), heardUntil + MOST_NEW);
            if (frames - heardUntil < LEAST_NEW) {
                return false;
            }
            const settled = Math.max(0, heardUntil - UNSETTLED);
            const from = Math.max(0, settled - CONTEXT);
            const offset = Math.max(0, from - LONGEST_HALF_WINDOW);
            const end = Math.min(length, (frames + LONGEST_HALF_WINDOW) * HOP);
            const recent = resampleRange(store.samples, step, offset * HOP, end);
            const gain = store.peak === 0 ? 1 : 1 / store.peak;
            const fresh = await model.activate(spectrogramOf(recent, { from: from - offset, to: frames - offset, gain }), tuning);
            remember(fresh, settled - from, settled);
            return true;
        },
    };
}
