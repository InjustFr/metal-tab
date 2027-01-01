import { clock } from './clock.ts';
import type { Tab, TabNote, Tuning } from './engine/contract.ts';
import { pitchClass } from './noteNames.ts';

const SECONDS_PER_DASH = 0.06;
const MOST_DASHES = 12;
const WIDEST_SYSTEM = 76;
const SAME_MOMENT = 0.02;

interface Column {
    readonly start: number;
    readonly notes: readonly TabNote[];
    readonly width: number;
}

const bendText = (note: TabNote): string => (note.bend >= 0.5 ? `b${note.fret + Math.round(note.bend)}` : '');
const fretText = (note: TabNote): string => `${note.fret}${bendText(note)}`;

function columnsOf(notes: readonly TabNote[]): Column[] {
    const groups: TabNote[][] = [];
    for (const note of notes) {
        const group = groups.at(-1);
        if (group?.[0] && note.start - group[0].start <= SAME_MOMENT) group.push(note);
        else groups.push([note]);
    }
    return groups.map((group, index) => {
        const start = group[0]?.start ?? 0;
        const next = groups[index + 1]?.[0]?.start;
        const text = Math.max(...group.map((note) => fretText(note).length));
        const gap = next === undefined ? 0 : Math.round((next - start) / SECONDS_PER_DASH);
        return { start, notes: group, width: Math.max(text + 1, Math.min(MOST_DASHES, gap)) };
    });
}

function systemsOf(columns: readonly Column[]): Column[][] {
    const systems: Column[][] = [];
    let width = Infinity;
    for (const column of columns) {
        if (width + column.width > WIDEST_SYSTEM) {
            systems.push([]);
            width = 0;
        }
        systems.at(-1)?.push(column);
        width += column.width;
    }
    return systems;
}

function palmMuteLine(system: readonly Column[]): string {
    let open = false;
    return system.map(({ notes, width }) => {
        const muted = notes.some(({ palmMuted }) => palmMuted);
        const text = muted ? (open ? '-' : 'PM-').padEnd(width, '-').slice(0, width) : ' '.repeat(width);
        open = muted;
        return text;
    }).join('').trimEnd();
}

function systemLines(system: readonly Column[], tuning: Tuning): string[] {
    const mutes = palmMuteLine(system);
    const strings = tuning.map((open, at) => {
        const cells = system.map(({ notes, width }) => {
            const played = notes.find(({ string }) => string === at + 1);
            return (played ? fretText(played) : '').padEnd(width, '-');
        });
        return `${pitchClass(open).padEnd(2)}|-${cells.join('')}|`;
    });
    return [clock(system[0]?.start ?? 0), ...(mutes ? [`    ${mutes}`] : []), ...strings, ''];
}

export const tabText = (tab: Tab): string => systemsOf(columnsOf(tab.notes)).flatMap((system) => systemLines(system, tab.tuning)).join('\n');
