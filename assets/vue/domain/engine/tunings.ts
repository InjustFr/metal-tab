import type { Tuning } from './contract.ts';

export interface KnownTuning {
    readonly tuning: Tuning;
    readonly rarity: number;
}

export const STANDARD: Tuning = [64, 59, 55, 50, 45, 40];
const SEVEN: Tuning = [...STANDARD, 35];
const EIGHT: Tuning = [...SEVEN, 30];

function lowered(tuning: Tuning, semitones: number): Tuning {
    return tuning.map((open) => open - semitones);
}

function dropped(tuning: Tuning): Tuning {
    return tuning.map((open, index) => (index === tuning.length - 1 ? open - 2 : open));
}

function family(base: Tuning, rarities: readonly number[]): readonly KnownTuning[] {
    return rarities.map((rarity, semitones) => ({ tuning: lowered(base, semitones), rarity }));
}

export const KNOWN_TUNINGS: readonly KnownTuning[] = [
    ...family(STANDARD, [0, 0.3, 0.6, 0.9, 0.7, 0.8, 1.2, 1.4]),
    ...family(dropped(STANDARD), [0.2, 0.5, 0.4, 0.6, 0.8, 0.9, 1.3]),
    ...family(SEVEN, [1, 1.1, 1.2, 1.5]),
    ...family(dropped(SEVEN), [1, 1.2, 1.2, 1.5]),
    ...family(EIGHT, [1.5, 1.7]),
    ...family(dropped(EIGHT), [1.5, 1.7]),
];
