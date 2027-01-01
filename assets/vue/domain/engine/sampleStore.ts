export interface SampleStore {
    readonly samples: Float32Array;
    readonly peak: number;
    add(samples: Float32Array): void;
}

const FIRST_CAPACITY = 2 ** 20;

export function createSampleStore(): SampleStore {
    let buffer = new Float32Array(FIRST_CAPACITY);
    let length = 0;
    let peak = 0;
    return {
        get samples() {
            return buffer.subarray(0, length);
        },
        get peak() {
            return peak;
        },
        add(samples) {
            while (length + samples.length > buffer.length) {
                const larger = new Float32Array(buffer.length * 2);
                larger.set(buffer);
                buffer = larger;
            }
            buffer.set(samples, length);
            length += samples.length;
            peak = samples.reduce((highest, sample) => Math.max(highest, Math.abs(sample)), peak);
        },
    };
}
