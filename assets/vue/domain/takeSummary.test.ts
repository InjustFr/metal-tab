import { describe, expect, it } from 'vitest';
import type { Mark, NoteMark, Take } from './engine/contract.ts';
import { summarize, takeUntil } from './takeSummary.ts';

const marked = (noteIndex: number, mark: Mark, over: Partial<NoteMark> = {}): NoteMark => ({ noteIndex, mark, unsure: false, deviationMs: 0, heardPitch: 40, heardString: 6, confidence: 1, ...over });
const take = (marks: NoteMark[], extras: Take['extras'] = []): Take => ({ latency: 0.1, marks, extras });

describe('take summary', () => {
    it('counts each mark and each extra note (C1)', () => {
        const summary = summarize(take([marked(0, 'right'), marked(1, 'late'), marked(2, 'wrong'), marked(3, 'right')], [{ start: 1, pitch: 40, confidence: 1 }]));
        expect(summary).toEqual({ right: 2, early: 0, late: 1, wrong: 1, missed: 0, unsure: 0, extra: 1, share: 0.5 });
    });

    it('never counts an unsure note as a mistake, nor in the share (C4)', () => {
        const summary = summarize(take([marked(0, 'right'), marked(1, 'wrong', { unsure: true })]));
        expect(summary).toMatchObject({ wrong: 0, unsure: 1, share: 1 });
    });

    it('has no share when nothing could be judged', () => {
        expect(summarize(take([])).share).toBeNull();
    });

    it('drops what comes after the player stopped', () => {
        const notes = [{ start: 0 }, { start: 5 }];
        const stopped = takeUntil(take([marked(0, 'right'), marked(1, 'missed')], [{ start: 6, pitch: 40, confidence: 1 }]), notes, 3);
        expect(stopped.marks).toHaveLength(1);
        expect(stopped.extras).toHaveLength(0);
    });
});
