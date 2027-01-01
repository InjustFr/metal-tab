import type { JudgeOptions, LiveTake, NoteMark, NoteModel, Tab, Take } from './contract.ts';
import { expectedNotes } from './expected.ts';
import { listen, SECONDS_PER_FRAME } from './heard.ts';
import { judgeHeard } from './judgement.ts';
import { createLiveHearing } from './liveHearing.ts';
import { createSampleStore } from './sampleStore.ts';

const SETTLING = 0.3;
const LONGEST_DELAY = 0.4;
const LEAST_EXPECTED = 6;

export function createLiveTake(
    model: NoteModel, tab: Tab, sampleRate: number, options: JudgeOptions, judgeAll: (samples: Float32Array) => Promise<Take>,
): LiveTake {
    const expected = expectedNotes(tab, options);
    const settled = new Set<number>();
    const store = createSampleStore();
    const hearing = createLiveHearing(model, tab.tuning, store, sampleRate);

    function newMarks(): readonly NoteMark[] {
        const heard = listen(hearing.activations, tab.tuning, model.thresholds);
        const from = hearing.firstFrame * SECONDS_PER_FRAME;
        const near = expected.filter(({ time }) => time >= from && time < from + heard.until)
            .map((note) => ({ ...note, time: note.time - from }));
        const played = near.filter(({ time }) => time + LONGEST_DELAY + SETTLING < heard.until);
        if (options.latency === undefined && played.length < LEAST_EXPECTED) {
            return [];
        }
        const { latency, marks: nearMarks } = judgeHeard(options.latency === undefined ? played : near, heard, options.latency);
        const ready = new Set(near.filter(({ time }) => time + latency + SETTLING < heard.until).map(({ noteIndex }) => noteIndex));
        const marks = nearMarks
            .filter(({ noteIndex }) => ready.has(noteIndex) && !settled.has(noteIndex));
        marks.forEach(({ noteIndex }) => settled.add(noteIndex));
        return marks;
    }

    return {
        async push(samples) {
            store.add(samples);
            return await hearing.hearMore() ? newMarks() : [];
        },
        finish: () => judgeAll(store.samples),
    };
}
