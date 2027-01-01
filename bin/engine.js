import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createHarmonicModel } from '../assets/vue/domain/engine/harmonicModel.ts';
import { createOnnxModel } from '../assets/vue/infrastructure/engine/onnxModel.ts';

export const DECODED_RATE = 44_100;

const MODEL = new URL('../assets/models/strings.onnx', import.meta.url);

export async function loadModel(file = MODEL) {
    const settings = new URL(String(file).replace(/\.onnx$/, '.json'), import.meta.url);
    if (!existsSync(file)) {
        console.error('No trained model: using the signal-processing fallback');
        return createHarmonicModel();
    }
    const { onsetThreshold, sustainThreshold } = JSON.parse(readFileSync(settings, 'utf8'));
    return createOnnxModel(readFileSync(file), { onset: onsetThreshold, sustain: sustainThreshold });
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
