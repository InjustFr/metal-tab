import type { Tuning } from '../../domain/engine/contract.ts';
import { tuningLetters } from '../../domain/noteNames.ts';
import { TUNINGS } from '../../domain/tab.ts';

export const DETECTED = 'detected';

export const tuningKey = (tuning: Tuning): string => tuning.join('-');

export function tuningOptions(current: Tuning | null): { value: string; label: string }[] {
    const known = TUNINGS.map(({ name, pitches }) => ({ value: tuningKey(pitches), label: `${name} (${tuningLetters(pitches)})` }));
    if (!current || known.some(({ value }) => value === tuningKey(current))) return known;
    return [{ value: tuningKey(current), label: tuningLetters(current) }, ...known];
}

export const tuningOf = (key: string): Tuning | null => (key === DETECTED ? null : key.split('-').map(Number));
