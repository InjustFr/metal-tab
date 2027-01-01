const LOBES = 12;
const TABLE_STEPS = 512;

function windowedSinc(cutoff: number): Float64Array {
    return Float64Array.from({ length: LOBES * TABLE_STEPS + 2 }, (_, index) => {
        const offset = index / TABLE_STEPS;
        const angle = Math.PI * offset * cutoff;
        const sinc = angle === 0 ? 1 : Math.sin(angle) / angle;
        return offset >= LOBES ? 0 : cutoff * sinc * (0.5 + 0.5 * Math.cos((Math.PI * offset) / LOBES));
    });
}

export function resampleRange(samples: Float32Array, step: number, from: number, to: number): Float32Array {
    const cutoff = Math.min(1, 1 / step);
    const kernel = windowedSinc(cutoff);
    const output = new Float32Array(Math.max(0, to - from));
    for (let index = 0; index < output.length; index += 1) {
        const position = (from + index) * step;
        const center = Math.floor(position);
        let sum = 0;
        for (let source = Math.max(0, center - LOBES + 1); source <= center + LOBES; source += 1) {
            sum += (samples[source] ?? 0) * (kernel[Math.round(Math.abs(source - position) * TABLE_STEPS)] ?? 0);
        }
        output[index] = sum;
    }
    return output;
}

export function resample(samples: Float32Array, step: number): Float32Array {
    return step === 1 ? samples : resampleRange(samples, step, 0, Math.floor(samples.length / step));
}
