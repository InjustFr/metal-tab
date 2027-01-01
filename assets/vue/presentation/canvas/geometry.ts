export const HEAD = 52;
export const FOOT = 64;
export const GUTTER = 36;
const PLAYHEAD_SHARE = 0.3;

export interface Geometry {
    readonly width: number;
    readonly height: number;
    readonly spacing: number;
    readonly fretSize: number;
    readonly scale: number;
    readonly playhead: number;
}

export const spacingFor = (width: number): number => Math.round(Math.min(48, Math.max(34, width / 22)));

export const fretWidthFor = (spacing: number): number => spacing * 0.95;

export function geometryOf(width: number, strings: number, scale: number): Geometry {
    const spacing = spacingFor(width);
    return {
        width,
        height: HEAD + spacing * (strings - 1) + FOOT,
        spacing,
        fretSize: Math.round(spacing * 0.62),
        scale,
        playhead: Math.round(GUTTER + (width - GUTTER) * PLAYHEAD_SHARE),
    };
}

export const xAt = (geometry: Geometry, now: number, time: number): number => geometry.playhead + (time - now) * geometry.scale;

export const timeAt = (geometry: Geometry, now: number, x: number): number => now + (x - geometry.playhead) / geometry.scale;

export const yOf = (geometry: Geometry, string: number): number => HEAD + geometry.spacing * (string - 1);

export const stringAt = (geometry: Geometry, y: number): number => Math.round((y - HEAD) / geometry.spacing) + 1;
