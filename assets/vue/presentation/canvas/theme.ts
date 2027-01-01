import type { Verdict } from '../../domain/takeSummary.ts';

export interface Theme {
    readonly ground: string;
    readonly line: string;
    readonly edge: string;
    readonly muted: string;
    readonly text: string;
    readonly onText: string;
    readonly onMark: string;
    readonly plain: string;
    readonly wound: string;
    readonly extra: string;
    readonly font: string;
    readonly marks: Record<Verdict, string>;
}

export function readTheme(element: Element): Theme {
    const style = getComputedStyle(element);
    const token = (name: string): string => style.getPropertyValue(`--${name}`).trim();
    return {
        ground: token('color-ground'),
        line: token('color-line'),
        edge: token('color-edge'),
        muted: token('color-muted'),
        text: token('color-text'),
        onText: token('color-on-text'),
        onMark: token('color-on-mark'),
        plain: token('string-plain'),
        wound: token('string-wound'),
        extra: token('mark-extra'),
        font: token('font-body'),
        marks: {
            right: token('mark-right'),
            early: token('mark-early'),
            late: token('mark-late'),
            wrong: token('mark-wrong'),
            missed: token('mark-missed'),
            unsure: token('mark-unsure'),
        },
    };
}
