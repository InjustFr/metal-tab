import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createHarmonicModel } from '../assets/vue/domain/engine/harmonicModel.ts';
import { createOnnxEar } from '../assets/vue/infrastructure/engine/onnxEar.ts';
import { createOnnxModel } from '../assets/vue/infrastructure/engine/onnxModel.ts';

export const DECODED_RATE = 44_100;

const EAR = new URL('../assets/models/ear.onnx', import.meta.url);
const MODEL = new URL('../assets/models/strings.onnx', import.meta.url);

export async function loadModel(file = MODEL) {
    if (!existsSync(file)) {
        console.error('No trained model: using the signal-processing fallback');
        return createHarmonicModel();
    }
    return { ...await createOnnxModel(readFileSync(file)), hearStrings: await createOnnxEar(readFileSync(EAR)) };
}

export function decodeAudio(path) {
    const { status, stdout, stderr } = spawnSync(
        'ffmpeg',
        ['-v', 'error', '-i', path, '-ac', '1', '-ar', String(DECODED_RATE), '-f', 'f32le', '-'],
        { maxBuffer: 2 ** 31 - 1 },
    );
    if (status !== 0) {
        throw new Error(`Cannot read ${path}: ${stderr}`);
    }
    return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength));
}
