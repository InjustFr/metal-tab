import { ENGINE_SAMPLE_RATE, type Tab, type TabNote, type Tuning } from './contract.ts';
import { midiToFrequency } from './filterbank.ts';
import { STANDARD } from './tunings.ts';

const RELEASE = 0.1 * ENGINE_SAMPLE_RATE;

export function noteAt(start: number, string: number, fret: number, duration = 0.3): TabNote {
    return { start, end: start + duration, string, fret, palmMuted: false, bend: 0, confidence: 1 };
}

export function pitchOf(tuning: Tuning, { string, fret }: TabNote): number {
    return (tuning[string - 1] ?? NaN) + fret;
}

export function tabOf(notes: readonly TabNote[], tuning: Tuning = STANDARD): Tab {
    return { tuning, notes };
}

export function playedBy({ tuning, notes }: Tab, seconds: number, { cents = 0, drive = 4 } = {}): Float32Array {
    const samples = new Float32Array(Math.round(seconds * ENGINE_SAMPLE_RATE));
    notes.forEach((note) => {
        const frequency = midiToFrequency(pitchOf(tuning, note) + cents / 100);
        const first = Math.round(note.start * ENGINE_SAMPLE_RATE);
        const last = Math.min(samples.length, Math.round(note.end * ENGINE_SAMPLE_RATE));
        for (let index = first; index < last; index += 1) {
            const time = (index - first) / ENGINE_SAMPLE_RATE;
            const wave = [1, 2, 3, 4, 5, 6].reduce((sum, harmonic) =>
                sum + (Math.sin(2 * Math.PI * frequency * harmonic * time) / harmonic) * Math.exp(-time * (1 + harmonic)), 0);
            const release = Math.sin((Math.PI / 2) * Math.min(1, (last - index) / RELEASE)) ** 2;
            samples[index] = (samples[index] ?? 0) + wave * release;
        }
    });
    return samples.map((sample) => Math.tanh(drive * sample));
}
