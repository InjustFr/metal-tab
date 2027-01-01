const RATE = 44100;
const STEP_SECONDS = 0.25;
const REST_SECONDS = 0.5;
const HEADER_BYTES = 44;
const LOUDNESS = 20000;
const PITCHES = [40, 40, 43, 40, 45, 40, 46, 45];

function pluck(samples: Float32Array, start: number, pitch: number): void {
    const period = Math.floor(RATE / (440 * 2 ** ((pitch - 69) / 12)));
    const string = Array.from({ length: period }, (_, index) => Math.sin(index * index * 12.9898) % 1);
    for (let time = 0; time < RATE * (STEP_SECONDS - 0.02); time++) {
        const here = time % period;
        const value = string[here] ?? 0;
        string[here] = (value + (string[(here + 1) % period] ?? 0)) * 0.498;
        samples[start + time] = value;
    }
}

export function riff(): Buffer {
    const samples = new Float32Array(Math.ceil(RATE * (REST_SECONDS * 2 + STEP_SECONDS * PITCHES.length)));
    PITCHES.forEach((pitch, index) => { pluck(samples, Math.round(RATE * (REST_SECONDS + index * STEP_SECONDS)), pitch); });
    const file = Buffer.alloc(HEADER_BYTES + samples.length * 2);
    file.write('RIFF', 0);
    file.writeUInt32LE(file.length - 8, 4);
    file.write('WAVEfmt ', 8);
    file.writeUInt32LE(16, 16);
    file.writeUInt16LE(1, 20);
    file.writeUInt16LE(1, 22);
    file.writeUInt32LE(RATE, 24);
    file.writeUInt32LE(RATE * 2, 28);
    file.writeUInt16LE(2, 32);
    file.writeUInt16LE(16, 34);
    file.write('data', 36);
    file.writeUInt32LE(samples.length * 2, 40);
    let smoothed = 0;
    samples.forEach((value, index) => {
        smoothed += 0.5 * (Math.tanh(value * 8) - smoothed);
        file.writeInt16LE(Math.round(smoothed * LOUDNESS), HEADER_BYTES + index * 2);
    });
    return file;
}
