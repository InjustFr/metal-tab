export interface Fft {
    readonly size: number;
    transform(real: Float64Array, imaginary: Float64Array): void;
}

function bitReversal(size: number): Uint32Array {
    const bits = Math.log2(size);
    return Uint32Array.from({ length: size }, (_, index) => {
        let reversed = 0;
        for (let bit = 0; bit < bits; bit += 1) {
            reversed |= ((index >> bit) & 1) << (bits - 1 - bit);
        }
        return reversed;
    });
}

function swap(values: Float64Array, first: number, second: number): void {
    const kept = values[first] ?? 0;
    values[first] = values[second] ?? 0;
    values[second] = kept;
}

export function createFft(size: number): Fft {
    if (size < 2 || !Number.isInteger(Math.log2(size))) {
        throw new RangeError('The FFT size must be a power of two');
    }
    const order = bitReversal(size);
    const cosines = Float64Array.from({ length: size / 2 }, (_, index) => Math.cos((2 * Math.PI * index) / size));
    const sines = Float64Array.from({ length: size / 2 }, (_, index) => -Math.sin((2 * Math.PI * index) / size));

    function reorder(real: Float64Array, imaginary: Float64Array): void {
        order.forEach((target, index) => {
            if (target > index) {
                swap(real, index, target);
                swap(imaginary, index, target);
            }
        });
    }

    function butterflies(real: Float64Array, imaginary: Float64Array, half: number): void {
        const stride = size / (2 * half);
        for (let start = 0; start < size; start += 2 * half) {
            for (let offset = 0; offset < half; offset += 1) {
                const top = start + offset;
                const bottom = top + half;
                const cosine = cosines[offset * stride] ?? 0;
                const sine = sines[offset * stride] ?? 0;
                const bottomReal = real[bottom] ?? 0;
                const bottomImaginary = imaginary[bottom] ?? 0;
                const turnedReal = bottomReal * cosine - bottomImaginary * sine;
                const turnedImaginary = bottomReal * sine + bottomImaginary * cosine;
                const topReal = real[top] ?? 0;
                const topImaginary = imaginary[top] ?? 0;
                real[bottom] = topReal - turnedReal;
                imaginary[bottom] = topImaginary - turnedImaginary;
                real[top] = topReal + turnedReal;
                imaginary[top] = topImaginary + turnedImaginary;
            }
        }
    }

    return {
        size,
        transform(real, imaginary) {
            reorder(real, imaginary);
            for (let half = 1; half < size; half *= 2) {
                butterflies(real, imaginary, half);
            }
        },
    };
}
