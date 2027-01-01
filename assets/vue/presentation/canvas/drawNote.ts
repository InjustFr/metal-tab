import type { NoteMark, TabNote } from '../../domain/engine/contract.ts';
import { bendLabel, LOW_CONFIDENCE } from '../../domain/tabLayout.ts';
import { verdictOf, type Verdict } from '../../domain/takeSummary.ts';
import type { Geometry } from './geometry.ts';
import type { Theme } from './theme.ts';

export interface NoteLook {
    readonly mark: NoteMark | null;
    readonly selected: boolean;
    readonly sounding: boolean;
}

interface Pen {
    readonly context: CanvasRenderingContext2D;
    readonly theme: Theme;
    readonly geometry: Geometry;
}

function pickPath(context: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    const half = size * 0.56;
    context.beginPath();
    context.moveTo(x, y + size * 0.62);
    context.bezierCurveTo(x - half * 0.5, y + size * 0.5, x - half * 1.2, y - size * 0.1, x - half, y - size * 0.34);
    context.bezierCurveTo(x - half * 0.8, y - size * 0.56, x + half * 0.8, y - size * 0.56, x + half, y - size * 0.34);
    context.bezierCurveTo(x + half * 1.2, y - size * 0.1, x + half * 0.5, y + size * 0.5, x, y + size * 0.62);
    context.closePath();
}

function drawArrow(context: CanvasRenderingContext2D, x: number, y: number, towards: -1 | 1): void {
    context.beginPath();
    context.moveTo(x, y - 5);
    context.lineTo(x + towards * 6, y);
    context.lineTo(x, y + 5);
    context.fill();
}

function drawVerdict({ context, theme, geometry }: Pen, x: number, y: number, verdict: Verdict): void {
    const size = geometry.spacing * 0.86;
    pickPath(context, x, y, size);
    context.fillStyle = verdict === 'missed' ? theme.ground : theme.marks[verdict];
    context.fill();
    if (verdict === 'missed') {
        context.strokeStyle = theme.marks.missed;
        context.lineWidth = 2;
        context.setLineDash([4, 4]);
        context.stroke();
        context.setLineDash([]);
    }
    if (verdict === 'early') drawArrow(context, x - size * 0.68, y, -1);
    if (verdict === 'late') drawArrow(context, x + size * 0.68, y, 1);
}

function drawPlate({ context, theme, geometry }: Pen, x: number, y: number, width: number, look: NoteLook): void {
    const height = geometry.fretSize * 1.15;
    context.fillStyle = look.sounding ? theme.text : theme.ground;
    context.fillRect(x - width / 2, y - height / 2, width, height);
    if (!look.selected) return;
    context.strokeStyle = theme.text;
    context.lineWidth = 2;
    context.strokeRect(x - width / 2 - 3, y - height / 2 - 3, width + 6, height + 6);
}

function drawDoubt({ context, theme, geometry }: Pen, x: number, y: number, width: number): void {
    context.strokeStyle = theme.muted;
    context.fillStyle = theme.muted;
    context.lineWidth = 2;
    context.setLineDash([2, 4]);
    context.beginPath();
    context.arc(x, y, geometry.spacing * 0.43, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.font = `700 ${Math.round(geometry.fretSize * 0.55)}px ${theme.font}`;
    context.fillText('?', x + width / 2 + 7, y - geometry.fretSize * 0.5);
}

function drawBend({ context, theme, geometry }: Pen, x: number, y: number, bend: number): void {
    const top = y - geometry.spacing * 0.95;
    const tip = x + geometry.spacing * 0.75;
    context.strokeStyle = theme.text;
    context.fillStyle = theme.text;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x + geometry.fretSize * 0.5, y);
    context.quadraticCurveTo(tip, y, tip, top + 6);
    context.stroke();
    context.beginPath();
    context.moveTo(tip - 5, top + 7);
    context.lineTo(tip, top);
    context.lineTo(tip + 5, top + 7);
    context.fill();
    context.font = `600 ${Math.round(geometry.fretSize * 0.6)}px ${theme.font}`;
    context.fillText(bendLabel(bend), tip, top - 9);
}

function drawSustain({ context, theme, geometry }: Pen, note: TabNote, x: number, y: number): void {
    const length = (note.end - note.start) * geometry.scale - geometry.spacing * 0.5;
    if (length < geometry.spacing * 0.5) return;
    context.fillStyle = theme.edge;
    context.fillRect(x + geometry.spacing * 0.4, y - 3, length, 6);
}

export function drawNote(pen: Pen, note: TabNote, x: number, y: number, look: NoteLook): void {
    const { context, theme, geometry } = pen;
    const verdict = look.mark ? verdictOf(look.mark) : null;
    const fret = String(note.fret);
    const width = geometry.fretSize * (fret.length === 2 ? 1.25 : 0.8);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    drawSustain(pen, note, x, y);
    if (note.confidence < LOW_CONFIDENCE && !verdict) drawDoubt(pen, x, y, width);
    if (verdict) drawVerdict(pen, x, y, verdict);
    else drawPlate(pen, x, y, width, look);
    const onPick = verdict !== null && verdict !== 'missed';
    context.fillStyle = onPick ? theme.onMark : look.sounding && !verdict ? theme.onText : theme.text;
    context.font = `700 ${geometry.fretSize * (fret.length === 2 && verdict ? 0.85 : 1)}px ${theme.font}`;
    context.fillText(fret, x, y + 1);
    if (note.bend > 0) drawBend(pen, x, y, note.bend);
}
