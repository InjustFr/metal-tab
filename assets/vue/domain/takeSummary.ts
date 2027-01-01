import type { Mark, NoteMark, Take } from './engine/contract.ts';

export type Verdict = Mark | 'unsure';

export const VERDICTS: readonly Verdict[] = ['right', 'early', 'late', 'wrong', 'missed', 'unsure'];

export type TakeSummary = Record<Verdict | 'extra', number> & { share: number | null };

export const verdictOf = ({ mark, unsure }: Pick<NoteMark, 'mark' | 'unsure'>): Verdict => (unsure ? 'unsure' : mark);

export function summarize(take: Take): TakeSummary {
    const counts = { right: 0, early: 0, late: 0, wrong: 0, missed: 0, unsure: 0 };
    for (const mark of take.marks) counts[verdictOf(mark)]++;
    const judged = take.marks.length - counts.unsure;
    return { ...counts, extra: take.extras.length, share: judged === 0 ? null : counts.right / judged };
}

export const takeUntil = (take: Take, notes: readonly { readonly start: number }[], stoppedAt: number): Take => ({
    ...take,
    marks: take.marks.filter(({ noteIndex }) => (notes[noteIndex]?.start ?? Infinity) <= stoppedAt),
    extras: take.extras.filter(({ start }) => start <= stoppedAt),
});
