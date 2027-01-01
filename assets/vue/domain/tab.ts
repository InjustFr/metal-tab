import type { Tab, TabNote, Tuning } from './engine/contract.ts';

export const STANDARD_TUNING: Tuning = [64, 59, 55, 50, 45, 40];
export const HIGHEST_FRET = 24;

export const TUNINGS: readonly { readonly name: string; readonly pitches: Tuning }[] = [
    { name: 'E standard', pitches: STANDARD_TUNING },
    { name: 'Drop D', pitches: [64, 59, 55, 50, 45, 38] },
    { name: 'D# standard', pitches: [63, 58, 54, 49, 44, 39] },
    { name: 'Drop C#', pitches: [63, 58, 54, 49, 44, 37] },
    { name: 'D standard', pitches: [62, 57, 53, 48, 43, 38] },
    { name: 'Drop C', pitches: [62, 57, 53, 48, 43, 36] },
    { name: 'C# standard', pitches: [61, 56, 52, 47, 42, 37] },
    { name: 'Drop B', pitches: [61, 56, 52, 47, 42, 35] },
    { name: 'C standard', pitches: [60, 55, 51, 46, 41, 36] },
    { name: 'Drop A#', pitches: [60, 55, 51, 46, 41, 34] },
    { name: 'B standard', pitches: [59, 54, 50, 45, 40, 35] },
    { name: 'Drop A', pitches: [59, 54, 50, 45, 40, 33] },
    { name: '7 · B standard', pitches: [64, 59, 55, 50, 45, 40, 35] },
    { name: '7 · Drop A', pitches: [64, 59, 55, 50, 45, 40, 33] },
    { name: '8 · F# standard', pitches: [64, 59, 55, 50, 45, 40, 35, 30] },
    { name: '8 · Drop E', pitches: [64, 59, 55, 50, 45, 40, 35, 28] },
];

export type RefusalReason = 'overlap' | 'outOfNeck' | 'unplayable';

export class TabRefusal extends Error {
    readonly reason: RefusalReason;

    constructor(reason: RefusalReason) {
        super(reason);
        this.reason = reason;
    }
}

export type NoteChange = Partial<Pick<TabNote, 'start' | 'end' | 'string' | 'fret' | 'palmMuted' | 'bend'>>;

const onNeck = (fret: number): boolean => Number.isInteger(fret) && fret >= 0 && fret <= HIGHEST_FRET;

const openPitch = (tuning: Tuning, string: number): number => {
    const pitch = tuning[string - 1];
    if (pitch === undefined) throw new TabRefusal('outOfNeck');
    return pitch;
};

export const pitchOf = (tuning: Tuning, note: Pick<TabNote, 'string' | 'fret'>): number => openPitch(tuning, note.string) + note.fret;

export function samePitchOn(tuning: Tuning, note: Pick<TabNote, 'string' | 'fret'>, string: number): number | null {
    const open = tuning[string - 1];
    if (open === undefined) return null;
    const fret = pitchOf(tuning, note) - open;
    return onNeck(fret) ? fret : null;
}

const collides = (note: TabNote, other: TabNote): boolean =>
    other.string === note.string && other.start < note.end && note.start < other.end;

const withNote = (tab: Tab, others: readonly TabNote[], note: TabNote): Tab => {
    openPitch(tab.tuning, note.string);
    if (!onNeck(note.fret) || note.start < 0 || note.end <= note.start) throw new TabRefusal('outOfNeck');
    if (others.some((other) => collides(note, other))) throw new TabRefusal('overlap');
    return { ...tab, notes: [...others, note].sort((a, b) => a.start - b.start) };
};

export function correctNote(tab: Tab, index: number, change: NoteChange): Tab {
    const note = tab.notes[index];
    if (!note) return tab;
    return withNote(tab, tab.notes.filter((other) => other !== note), { ...note, ...change, confidence: 1 });
}

export function addNote(tab: Tab, note: TabNote): Tab {
    const next = tab.notes.find((other) => other.string === note.string && other.start > note.start);
    return withNote(tab, tab.notes, { ...note, end: Math.min(note.end, next?.start ?? note.end), confidence: 1 });
}

export const removeNote = (tab: Tab, index: number): Tab => ({ ...tab, notes: tab.notes.filter((_, at) => at !== index) });

export function retune(tab: Tab, tuning: Tuning): Tab {
    const placed: TabNote[] = [];
    for (const note of tab.notes) {
        const pitch = pitchOf(tab.tuning, note);
        const candidates = tuning
            .map((open, at) => ({ ...note, string: at + 1, fret: pitch - open }))
            .filter((candidate) => onNeck(candidate.fret) && !placed.some((other) => collides(candidate, other)))
            .sort((a, b) => Math.abs(a.string - note.string) - Math.abs(b.string - note.string));
        const [best] = candidates;
        if (!best) throw new TabRefusal('unplayable');
        placed.push(best);
    }
    return { tuning, notes: placed };
}
