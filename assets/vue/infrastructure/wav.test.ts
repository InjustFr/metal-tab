import { describe, expect, it } from 'vitest';
import { wavBlob } from './wav.ts';

describe('wav file of a recording', () => {
    it('writes a 16-bit mono header and clips loud samples', async () => {
        const view = new DataView(await wavBlob(new Float32Array([0, 1, -2]), 48000).arrayBuffer());
        expect(view.byteLength).toBe(50);
        expect(view.getUint32(24, true)).toBe(48000);
        expect([44, 46, 48].map((at) => view.getInt16(at, true))).toEqual([0, 32767, -32767]);
    });
});
