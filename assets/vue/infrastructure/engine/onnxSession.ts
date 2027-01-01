import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import { STRING_COUNT, type Tuning } from '../../domain/engine/contract.ts';

export type ModelFile = string | Uint8Array;

export async function openSession(file: ModelFile): Promise<InferenceSession> {
    env.wasm.numThreads = 1;
    const options: InferenceSession.SessionOptions = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    return typeof file === 'string' ? InferenceSession.create(file, options) : InferenceSession.create(file, options);
}

export function tuningsOf(tuning: Tuning, count: number): Tensor {
    const pitches = BigInt64Array.from({ length: count * STRING_COUNT }, (_, index) => BigInt(tuning[index % STRING_COUNT] ?? 0));
    return new Tensor('int64', pitches, [count, STRING_COUNT]);
}

export function valuesOf(outputs: InferenceSession.OnnxValueMapType, name: string): Float32Array {
    const values = outputs[name]?.data;
    if (!(values instanceof Float32Array)) {
        throw new TypeError(`The model gives no ${name}`);
    }
    return values;
}
