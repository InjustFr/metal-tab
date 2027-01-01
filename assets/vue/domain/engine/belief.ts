import { LOWEST_PITCH, PITCH_COUNT, STRING_COUNT, type Activations } from './contract.ts';

const WEIGHTS = { peak: 0.26, attack: 1.24, before: -0.66, after: 1.66, later: 0.86, bias: -1.78 };
const ATTACK_REACH = 2;
const SMALLEST = 0.001;
const MUTED = 0.2;
const MUTE_REACH = 7;

function meanPitch({ pitch }: Activations, midi: number, from: number, length: number): number {
    let sum = 0;
    for (let frame = Math.max(0, from); frame < from + length; frame += 1) {
        sum += pitch[frame * PITCH_COUNT + midi - LOWEST_PITCH] ?? 0;
    }
    return sum / length;
}

function isMuted({ mute }: Activations, frame: number): boolean {
    return mute.subarray(frame * STRING_COUNT, (frame + MUTE_REACH) * STRING_COUNT).some((value) => value >= MUTED);
}

export function beliefIn(activations: Activations, onsets: Float32Array, frame: number, midi: number): number {
    const onsetAt = (at: number): number => onsets[at * PITCH_COUNT + midi - LOWEST_PITCH] ?? 0;
    const peak = Math.min(1 - SMALLEST, Math.max(SMALLEST, onsetAt(frame)));
    let attack = 0;
    for (let at = Math.max(0, frame - ATTACK_REACH); at <= frame + ATTACK_REACH; at += 1) {
        attack += onsetAt(at);
    }
    const score = WEIGHTS.bias
        + WEIGHTS.peak * Math.log(peak / (1 - peak))
        + WEIGHTS.attack * Math.log(Math.max(SMALLEST, attack))
        + WEIGHTS.before * meanPitch(activations, midi, frame - 8, 6)
        + WEIGHTS.after * meanPitch(activations, midi, frame + 2, 6)
        + WEIGHTS.later * meanPitch(activations, midi, frame + 10, 10);
    const belief = 1 / (1 + Math.exp(-score));
    return isMuted(activations, frame) ? Math.max(belief, peak) : belief;
}
