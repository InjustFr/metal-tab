import { BIN_COUNT, type Spectrogram } from './contract.ts';

const LAG = 2;
const NEIGHBOURHOOD = 8;
const PEAK_REACH = 3;
const FAINT = 0.35;
const FLOOR = 0.012;

function rises({ frames, data }: Spectrogram): Float64Array {
    return Float64Array.from({ length: frames }, (_, frame) => {
        if (frame < LAG) {
            return 0;
        }
        let rise = 0;
        for (let bin = 0; bin < BIN_COUNT; bin += 1) {
            rise += Math.max(0, (data[frame * BIN_COUNT + bin] ?? 0) - Math.max(FAINT, data[(frame - LAG) * BIN_COUNT + bin] ?? 0));
        }
        return rise / BIN_COUNT;
    });
}

function around(values: Float64Array, frame: number, reach: number): Float64Array {
    return values.subarray(Math.max(0, frame - reach), frame + reach + 1);
}

export function attackStrengths(spectrogram: Spectrogram): Float64Array {
    const flux = rises(spectrogram);
    return flux.map((rise, frame) => {
        const isPeak = around(flux, frame, PEAK_REACH).every((other) => other <= rise);
        const near = around(flux, frame, NEIGHBOURHOOD);
        const usual = near.reduce((sum, value) => sum + value, 0) / near.length;
        const excess = rise - usual - FLOOR;
        return isPeak && excess > 0 ? Math.min(1, 0.5 + 15 * excess) : 0;
    });
}
