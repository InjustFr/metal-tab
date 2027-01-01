import { Tensor } from 'onnxruntime-web/wasm';
import type { HearStrings } from '../../domain/engine/contract.ts';
import { IMAGE_SHAPE } from '../../domain/engine/earImage.ts';
import { openSession, tuningsOf, valuesOf, type ModelFile } from './onnxSession.ts';

export async function createOnnxEar(file: ModelFile): Promise<HearStrings> {
    const session = await openSession(file);
    return async (images, pitches, tuning) => valuesOf(await session.run({
        image: new Tensor('float32', images, [pitches.length, ...IMAGE_SHAPE]),
        pitch: new Tensor('int64', BigInt64Array.from(pitches, BigInt), [pitches.length]),
        tuning: tuningsOf(tuning, pitches.length),
    }), 'strings');
}
