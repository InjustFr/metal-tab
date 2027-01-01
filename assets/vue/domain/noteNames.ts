import type { Tuning } from './engine/contract.ts';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export const pitchClass = (pitch: number): string => NAMES[((pitch % 12) + 12) % 12] ?? '';

export const pitchName = (pitch: number): string => `${pitchClass(pitch)}${Math.floor(pitch / 12) - 1}`;

export const tuningLetters = (tuning: Tuning): string => [...tuning].reverse().map(pitchClass).join(' ');
