import type { NoteMark, Take } from './contract.ts';
import type { ExpectedNote } from './expected.ts';
import type { Heard } from './heard.ts';
import { estimateDelay, isDeviceDelay } from './latency.ts';
import { markTake } from './marks.ts';

const SAME_SOUND = 0.02;

function agreed(take: Take, rivals: readonly Take[]): Take {
    const isShared = ({ mark }: NoteMark, index: number): boolean =>
        rivals.every(({ marks }) => marks[index]?.mark === mark);
    return {
        latency: take.latency,
        marks: take.marks.map((mark, index) => (mark.mark === 'right' || isShared(mark, index) ? mark : { ...mark, unsure: true })),
        extras: take.extras.filter(({ start, pitch }) => rivals.every(({ latency, extras }) => extras.some((extra) =>
            extra.pitch === pitch && Math.abs(extra.start + latency - start - take.latency) < SAME_SOUND))),
    };
}

function playedOff(take: Take): Take {
    const offMs = take.latency * 1000;
    return {
        latency: 0,
        marks: take.marks.map((mark) => (mark.deviationMs === null ? { ...mark, unsure: true } : {
            ...mark,
            mark: mark.mark === 'wrong' ? 'wrong' : offMs > 0 ? 'late' : 'early',
            unsure: true,
            deviationMs: mark.deviationMs + offMs,
        })),
        extras: [],
    };
}

export function judgeHeard(expected: readonly ExpectedNote[], heard: Heard, knownLatency?: number): Take {
    if (knownLatency !== undefined) {
        return markTake(expected, heard, knownLatency);
    }
    const { likeliest, rivals } = estimateDelay(expected, heard.notes);
    const take = markTake(expected, heard, likeliest);
    return isDeviceDelay(likeliest)
        ? agreed(take, rivals.map((delay) => markTake(expected, heard, delay)))
        : playedOff(take);
}
