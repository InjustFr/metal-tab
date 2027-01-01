import type { JudgeOptions, Tab } from './contract.ts';

export interface ExpectedNote {
    readonly noteIndex: number;
    readonly time: number;
    readonly duration: number;
    readonly pitch: number;
    readonly string: number;
    readonly bend: number;
}

export function expectedNotes({ tuning, notes }: Tab, { from = 0, to = Infinity, speed = 1 }: JudgeOptions): readonly ExpectedNote[] {
    return notes.flatMap(({ start, end, string, fret, bend }, noteIndex) => {
        const open = tuning[string - 1];
        return open === undefined || start < from || start >= to ? [] : [{
            noteIndex, string, bend, pitch: open + fret, time: (start - from) / speed, duration: (end - start) / speed,
        }];
    });
}
