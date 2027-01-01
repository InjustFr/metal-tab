import { withChordDoubts } from './chordDoubts.ts';
import type { ExtraNote, NoteMark, Take } from './contract.ts';
import type { ExpectedNote } from './expected.ts';
import type { Heard, HeardNote } from './heard.ts';
import { matchPitches } from './matching.ts';

const ON_TIME_MS = 50;
const CLEARLY_OFF_MS = 60;
const SURE = 0.5;
const SURELY_PLAYED = 0.8;
const SAME_MOMENT = 0.1;
const SILENT = 0.3;
const TRACE = 0.05;
const ATTACK = 0.03;
const CONFUSABLE = [0, 7, 12, 19, 24, 28, 31];

function timed(note: ExpectedNote, heard: HeardNote, latency: number): NoteMark {
    const deviationMs = (heard.time - latency - note.time) * 1000;
    const offTime = Math.abs(deviationMs) > ON_TIME_MS;
    return {
        noteIndex: note.noteIndex,
        mark: offTime ? (deviationMs < 0 ? 'early' : 'late') : 'right',
        unsure: offTime && (Math.abs(deviationMs) < CLEARLY_OFF_MS || heard.confidence < SURE),
        deviationMs,
        heardPitch: heard.pitch,
        heardString: heard.string,
        confidence: heard.confidence,
    };
}

function unheard(note: ExpectedNote, sounding: number): NoteMark {
    return {
        noteIndex: note.noteIndex, mark: 'missed', unsure: sounding >= TRACE,
        deviationMs: null, heardPitch: null, heardString: null, confidence: 1 - sounding,
    };
}

function replaced(note: ExpectedNote, heard: HeardNote, sounding: number, latency: number): NoteMark {
    const confusable = CONFUSABLE.includes(Math.abs(heard.pitch - note.pitch));
    return {
        noteIndex: note.noteIndex, mark: 'wrong', unsure: sounding >= SILENT || heard.confidence < SURE || confusable,
        deviationMs: (heard.time - latency - note.time) * 1000,
        heardPitch: heard.pitch, heardString: heard.string, confidence: heard.confidence * (1 - sounding),
    };
}

function explains({ time, duration, pitch, bend }: ExpectedNote, note: HeardNote, latency: number): boolean {
    const after = note.time - latency - time;
    const interval = note.pitch - pitch;
    const isSounding = after > -SAME_MOMENT && after < duration + SAME_MOMENT;
    const isBend = bend > 0 && interval > 0 && interval <= Math.ceil(bend);
    const isAttack = Math.abs(after) <= ATTACK && Math.abs(interval) === 1;
    return isSounding && (isBend || isAttack || CONFUSABLE.includes(Math.abs(interval)));
}

function extraNote({ time, pitch, confidence }: HeardNote, latency: number): ExtraNote {
    return { start: time - latency, pitch, confidence };
}

export function markTake(expected: readonly ExpectedNote[], heard: Heard, latency: number): Take {
    const matched = matchPitches(expected, heard.notes, latency);
    const free = new Set(heard.notes);
    matched.forEach((note) => free.delete(note));
    const marks = expected.map((note) => {
        const match = matched.get(note);
        if (match) {
            return timed(note, match, latency);
        }
        const moment = note.time + latency;
        const sounding = heard.sounding(note.pitch, moment, moment + Math.min(note.duration, 0.15));
        const instead = [...free].filter(({ time, confidence }) => Math.abs(time - moment) <= SAME_MOMENT && confidence >= SILENT)
            .sort((a, b) => b.confidence - a.confidence)[0];
        if (!instead) {
            return unheard(note, sounding);
        }
        free.delete(instead);
        return replaced(note, instead, sounding, latency);
    });
    const first = expected[0]?.time ?? 0;
    const last = Math.max(0, ...expected.map(({ time, duration }) => time + duration));
    const extras = [...free].filter((note) => note.confidence >= SURELY_PLAYED && !expected.some((other) => explains(other, note, latency))
        && note.time - latency > first - SAME_MOMENT && note.time - latency < last);
    return { latency, marks: withChordDoubts(expected, marks), extras: extras.map((note) => extraNote(note, latency)) };
}
