import { describe, expect, it } from 'vitest';
import { createHarmonicModel } from '../../domain/engine/harmonicModel.ts';
import { loadModel } from './loadModel.ts';

const trained = { ...createHarmonicModel(), isTrained: true };
const hearStrings = (): Promise<Float32Array> => Promise.resolve(new Float32Array(0));

describe('loadModel', () => {
    it('loads the trained model', async () => {
        const asked: unknown[] = [];
        const model = await loadModel((file) => {
            asked.push(file);
            return Promise.resolve(trained);
        }, (file) => {
            asked.push(file);
            return Promise.resolve(hearStrings);
        });
        expect(model).toEqual({ ...trained, hearStrings });
        expect(asked).toEqual([expect.stringContaining('strings.onnx'), expect.stringContaining('ear.onnx')]);
    });

    it('keeps the trained model when only the ear cannot start', async () => {
        const model = await loadModel(() => Promise.resolve(trained), () => Promise.reject(new Error('No file')));
        expect(model).toBe(trained);
    });

    it('listens without the trained model when it cannot start', async () => {
        const model = await loadModel(() => Promise.reject(new Error('WebAssembly refused')));
        expect(model.isTrained).toBe(false);
    });
});
