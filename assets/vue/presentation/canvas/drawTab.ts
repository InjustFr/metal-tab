import type { ExtraNote, NoteMark, Tab } from '../../domain/engine/contract.ts';
import { clock } from '../../domain/clock.ts';
import { pitchClass, pitchName } from '../../domain/noteNames.ts';
import { palmMuteRuns, soundingAt, visibleRange, type Span } from '../../domain/tabLayout.ts';
import { drawNote } from './drawNote.ts';
import { FOOT, GUTTER, HEAD, timeAt, xAt, yOf, type Geometry } from './geometry.ts';
import type { Theme } from './theme.ts';

export interface Scene {
    readonly tab: Tab;
    readonly now: number;
    readonly loop: Span | null;
    readonly selected: number | null;
    readonly marks: ReadonlyMap<number, NoteMark>;
    readonly extras: readonly ExtraNote[];
}

interface Pen {
    readonly context: CanvasRenderingContext2D;
    readonly theme: Theme;
    readonly geometry: Geometry;
}

const LOWEST_PLAIN_PITCH = 55;
const MARGIN = 60;

const small = (theme: Theme, weight = 500): string => `${weight} 14px ${theme.font}`;

function drawStrings({ context, theme, geometry }: Pen, tab: Tab): void {
    tab.tuning.forEach((pitch, at) => {
        context.fillStyle = pitch >= LOWEST_PLAIN_PITCH ? theme.plain : theme.wound;
        const gauge = 1 + (at / (tab.tuning.length - 1)) * 2.5;
        context.fillRect(GUTTER, yOf(geometry, at + 1) - gauge / 2, geometry.width, gauge);
    });
}

function drawLoop({ context, theme, geometry }: Pen, now: number, loop: Span): void {
    const [from, to] = [xAt(geometry, now, loop.start), xAt(geometry, now, loop.end)];
    context.globalAlpha = 0.1;
    context.fillStyle = theme.text;
    context.fillRect(from, 0, to - from, geometry.height);
    context.globalAlpha = 1;
    context.fillRect(from - 1, 0, 2, geometry.height);
    context.fillRect(to - 1, 0, 2, geometry.height);
}

function drawSeconds({ context, theme, geometry }: Pen, now: number): void {
    const y = geometry.height - 12;
    context.font = small(theme);
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    const last = Math.ceil(timeAt(geometry, now, geometry.width));
    for (let second = Math.max(0, Math.floor(timeAt(geometry, now, 0))); second <= last; second++) {
        const x = xAt(geometry, now, second);
        context.fillStyle = theme.edge;
        context.fillRect(x, geometry.height - 24, 1, 6);
        context.fillStyle = theme.muted;
        context.fillText(clock(second), x + 4, y);
    }
}

function drawPalmMutes({ context, theme, geometry }: Pen, now: number, runs: readonly Span[]): void {
    context.font = small(theme, 600);
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillStyle = theme.text;
    context.strokeStyle = theme.text;
    context.lineWidth = 1.5;
    for (const run of runs) {
        const from = xAt(geometry, now, run.start) - 8;
        const to = Math.max(from + 30, xAt(geometry, now, run.end));
        if (to < 0 || from > geometry.width) continue;
        context.fillText('P.M.', from, 12);
        if (to - from < 44) continue;
        context.setLineDash([6, 5]);
        context.beginPath();
        context.moveTo(from + 36, 12);
        context.lineTo(to, 12);
        context.stroke();
        context.setLineDash([]);
        context.fillRect(to, 6, 1.5, 12);
    }
}

function drawExtras({ context, theme, geometry }: Pen, now: number, extras: readonly ExtraNote[]): void {
    const y = geometry.height - FOOT + 30;
    context.font = small(theme, 600);
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    context.fillStyle = theme.extra;
    for (const { start, pitch } of extras) {
        const x = xAt(geometry, now, start);
        context.beginPath();
        context.moveTo(x, y - 6);
        context.lineTo(x + 6, y);
        context.lineTo(x, y + 6);
        context.lineTo(x - 6, y);
        context.fill();
        context.fillText(pitchName(pitch), x + 9, y);
    }
}

function drawGutter({ context, theme, geometry }: Pen, tab: Tab): void {
    context.fillStyle = theme.ground;
    context.fillRect(0, 0, GUTTER, geometry.height);
    context.fillStyle = theme.text;
    context.fillRect(GUTTER - 2, HEAD - 2, 4, geometry.spacing * (tab.tuning.length - 1) + 4);
    context.font = `600 16px ${theme.font}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    tab.tuning.forEach((pitch, at) => context.fillText(pitchClass(pitch), GUTTER / 2 - 2, yOf(geometry, at + 1)));
}

export function drawTab(context: CanvasRenderingContext2D, theme: Theme, geometry: Geometry, scene: Scene): void {
    const pen: Pen = { context, theme, geometry };
    const { tab, now, loop, marks } = scene;
    context.clearRect(0, 0, geometry.width, geometry.height);
    drawStrings(pen, tab);
    if (loop) drawLoop(pen, now, loop);
    drawSeconds(pen, now);
    drawPalmMutes(pen, now, palmMuteRuns(tab.notes));
    context.fillStyle = theme.text;
    context.fillRect(geometry.playhead - 1, 22, 2, geometry.height - 46);
    const [first, last] = visibleRange(tab.notes, timeAt(geometry, now, GUTTER - MARGIN), timeAt(geometry, now, geometry.width + MARGIN));
    for (let index = first; index <= last; index++) {
        const note = tab.notes[index];
        if (note) drawNote(pen, note, xAt(geometry, now, note.start), yOf(geometry, note.string), { mark: marks.get(index) ?? null, selected: index === scene.selected, sounding: soundingAt(note, now) });
    }
    drawExtras(pen, now, scene.extras);
    drawGutter(pen, tab);
}
