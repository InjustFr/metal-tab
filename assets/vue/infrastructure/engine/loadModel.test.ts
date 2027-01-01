import { describe, expect, it } from 'vitest';
import { createHarmonicModel } from '../../domain/engine/harmonicModel.ts';
import { loadModel } from './loadModel.ts';

describe('loadModel', () => {
    it('loads the trained model', async () => {
        const trained = { ...createHarmonicModel(), isTrained: true };
        const asked: unknown[] = [];
        const model = await loadModel((file) => {
            asked.push(file);
            return Promise.resolve(trained);
        });
        expect(model).toBe(trained);
        expect(asked).toEqual([expect.stringContaining('strings.onnx')]);
    });

    it('listens without the trained model when it cannot start', async () => {
        const model = await loadModel(() => Promise.reject(new Error('WebAssembly refused')));
        expect(model.isTrained).toBe(false);
    });
});
