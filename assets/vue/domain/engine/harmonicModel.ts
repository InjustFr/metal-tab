import {
    BIN_COUNT, BINS_PER_SEMITONE, FRET_COUNT, LOWEST_PITCH, PITCH_COUNT, STRING_COUNT,
    type Activations, type NoteModel, type Spectrogram, type Tuning,
} from './contract.ts';
import { attackStrengths } from './attacks.ts';

const HARMONICS = 16;
const ITERATIONS = 20;
const LOW_BAND = 1e-4;
const NEGLIGIBLE = 1e-3;
const HIGH_FRET_PENALTY = 0.01;
const HELD_FROM = 2;
const HELD_TO = 6;
const FAINTEST = 0.3;
const QUIET_SHARE = 0.4;
const LOW_PITCHES = 52 - LOWEST_PITCH;
const PROOF_HARMONICS = [1, 2, 3, 4, 5, 6];
const LEAST_PROOF = 4;
const LOWEST_STANDARD = 40;
const AUDIBLE_SHARE = 0.15;
const PEAK_RATIO = 1.5;

interface Template {
    readonly pitch: number;
    readonly bins: Int32Array;
    readonly weights: Float64Array;
}

function template(pitch: number): Template {
    const parts = Array.from({ length: HARMONICS }, (_, index) => {
        const center = Math.round(BINS_PER_SEMITONE * (pitch + 12 * Math.log2(index + 1)));
        return [-1, 0, 1].map((offset) => ({ bin: center + offset, weight: (offset === 0 ? 1 : 0.5) / Math.sqrt(index + 1) }));
    }).flat().filter(({ bin }) => bin >= 0 && bin < BIN_COUNT);
    const total = parts.reduce((sum, { weight }) => sum + weight, 0);
    return {
        pitch,
        bins: Int32Array.from(parts, ({ bin }) => bin),
        weights: Float64Array.from(parts, ({ weight }) => weight / total),
    };
}

const templates = Array.from({ length: PITCH_COUNT }, (_, pitch) => template(pitch));

function compressedFrame({ frames, data }: Spectrogram, frame: number): Float64Array {
    return Float64Array.from({ length: BIN_COUNT }, (_, bin) => {
        const medium = data[(2 * frames + frame) * BIN_COUNT + bin] ?? 0;
        const long = data[(3 * frames + frame) * BIN_COUNT + bin] ?? 0;
        return 10 ** (medium + long - 2);
    });
}

function explain(mix: Float64Array, gains: Float64Array): void {
    mix.fill(LOW_BAND);
    for (const { pitch, bins, weights } of templates) {
        const gain = gains[pitch] ?? 0;
        for (let index = 0; gain > NEGLIGIBLE && index < bins.length; index += 1) {
            const bin = bins[index] ?? 0;
            mix[bin] = (mix[bin] ?? 0) + gain * (weights[index] ?? 0);
        }
    }
}

function correction({ bins, weights }: Template, observed: Float64Array, mix: Float64Array): number {
    let sum = 0;
    for (let index = 0; index < bins.length; index += 1) {
        const bin = bins[index] ?? 0;
        sum += ((weights[index] ?? 0) * (observed[bin] ?? 0)) / (mix[bin] ?? LOW_BAND);
    }
    return sum;
}

function pitchGains(observed: Float64Array): Float64Array {
    const gains = new Float64Array(PITCH_COUNT).fill(1);
    const mix = new Float64Array(BIN_COUNT);
    for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
        explain(mix, gains);
        for (const shape of templates) {
            const gain = gains[shape.pitch] ?? 0;
            gains[shape.pitch] = gain > NEGLIGIBLE ? gain * correction(shape, observed, mix) : 0;
        }
    }
    return gains;
}

function highestOf(values: Float64Array): number {
    return values.reduce((highest, value) => Math.max(highest, value), 0);
}

function hasHarmonics(observed: Float64Array, pitch: number): boolean {
    const quietest = AUDIBLE_SHARE * highestOf(observed);
    const level = (bin: number): number => Math.max(observed[bin - 1] ?? 0, observed[bin] ?? 0, observed[bin + 1] ?? 0);
    const audible = PROOF_HARMONICS.filter((harmonic) => {
        const center = Math.round(BINS_PER_SEMITONE * (pitch + 12 * Math.log2(harmonic)));
        const around = ((observed[center - BINS_PER_SEMITONE] ?? 0) + (observed[center + BINS_PER_SEMITONE] ?? 0)) / 2;
        return level(center) > Math.max(quietest, PEAK_RATIO * around);
    });
    return audible.length >= (pitch + LOWEST_PITCH < LOWEST_STANDARD ? PROOF_HARMONICS.length : LEAST_PROOF);
}

function provenGains(observed: Float64Array): Float64Array {
    return pitchGains(observed).map((gain, pitch) => (pitch >= LOW_PITCHES || hasHarmonics(observed, pitch) ? gain : 0));
}

function soundingShares(gains: Float64Array, quietest: number): Float64Array {
    const strongest = Math.max(highestOf(gains), quietest);
    return gains.map((gain) => (gain / strongest) ** 2);
}

function spread(target: Float32Array, frame: number, pitch: number, value: number, tuning: Tuning): void {
    tuning.forEach((open, string) => {
        const fret = pitch + LOWEST_PITCH - open;
        if (open > 0 && fret >= 0 && fret < FRET_COUNT) {
            target[(frame * STRING_COUNT + string) * FRET_COUNT + fret] = value * (1 - HIGH_FRET_PENALTY * fret);
        }
    });
}

function heldAfter(pitch: Float32Array, frame: number, index: number): number {
    let held = 0;
    for (let ahead = HELD_FROM; ahead <= HELD_TO; ahead += 1) {
        held += pitch[(frame + ahead) * PITCH_COUNT + index] ?? 0;
    }
    return held / (HELD_TO - HELD_FROM + 1);
}

export function createHarmonicModel(): NoteModel {
    return {
        isTrained: false,
        thresholds: { onset: 0.3, sustain: 0.2 },
        activate(spectrogram, tuning): Promise<Activations> {
            const { frames } = spectrogram;
            const pitch = new Float32Array(frames * PITCH_COUNT);
            const gains = Array.from({ length: frames }, (_, frame) => provenGains(compressedFrame(spectrogram, frame)));
            const quietest = Math.max(FAINTEST, QUIET_SHARE * Math.max(0, ...gains.map(highestOf)));
            gains.forEach((values, frame) => pitch.set(soundingShares(values, quietest), frame * PITCH_COUNT));
            const onset = new Float32Array(frames * STRING_COUNT * FRET_COUNT);
            const sustain = new Float32Array(frames * STRING_COUNT * FRET_COUNT);
            attackStrengths(spectrogram).forEach((attack, frame) => {
                for (let index = 0; index < PITCH_COUNT; index += 1) {
                    spread(sustain, frame, index, pitch[frame * PITCH_COUNT + index] ?? 0, tuning);
                    spread(onset, frame, index, attack > 0 ? attack * heldAfter(pitch, frame, index) : 0, tuning);
                }
            });
            return Promise.resolve({
                frames, onset, sustain, pitch,
                mute: new Float32Array(frames * STRING_COUNT),
                bend: new Float32Array(frames * STRING_COUNT),
            });
        },
    };
}
