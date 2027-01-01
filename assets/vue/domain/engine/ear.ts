import type { Candidate } from './candidates.ts';
import { ENGINE_SAMPLE_RATE, HOP, STRING_COUNT, type HearStrings, type Tuning } from './contract.ts';
import { IMAGE_SIZE, LATE, imageOf, type ListenedNote } from './earImage.ts';

const BATCH = 16;
const TOGETHER = 0.05;
const SHORTEST = 0.09;
const LONGEST = 0.38;
const SECONDS_PER_FRAME = HOP / ENGINE_SAMPLE_RATE;

export function spanOf(notes: readonly Candidate[], index: number): ListenedNote {
    const { frame, pitch } = notes[index] ?? { frame: 0, pitch: 0 };
    const start = frame * SECONDS_PER_FRAME;
    const next = notes.slice(index).find((other) => other.frame * SECONDS_PER_FRAME > start + TOGETHER);
    const length = Math.min(LONGEST, Math.max(SHORTEST, next ? next.frame * SECONDS_PER_FRAME - start : LONGEST));
    const others = notes.filter((other) => other.pitch !== pitch
        && other.frame * SECONDS_PER_FRAME < start + length
        && other.endFrame * SECONDS_PER_FRAME > start + LATE);
    return { start, pitch, length, others: others.map((other) => other.pitch) };
}

export async function withHeardStrings(
    notes: readonly Candidate[], samples: Float32Array, tuning: Tuning, hearStrings: HearStrings,
): Promise<readonly Candidate[]> {
    const heard: Candidate[] = [];
    for (let from = 0; from < notes.length; from += BATCH) {
        const batch = notes.slice(from, from + BATCH);
        const images = new Float32Array(batch.length * IMAGE_SIZE);
        batch.forEach((_, index) => images.set(imageOf(samples, spanOf(notes, from + index)), index * IMAGE_SIZE));
        const strings = await hearStrings(images, batch.map(({ pitch }) => pitch), tuning);
        batch.forEach((note, index) => heard.push({
            ...note, evidence: [...strings.subarray(index * STRING_COUNT, index * STRING_COUNT + tuning.length)],
        }));
    }
    return heard;
}
