import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '../domain/engine/contract.ts';
import { ApiError } from './http.ts';
import { httpLibrary } from './httpLibrary.ts';

const tab: Tab = { tuning: [64, 59, 55, 50, 45, 40], notes: [] };

function answering(...responses: Response[]) {
    const fetched = vi.fn<typeof fetch>();
    for (const response of responses) fetched.mockResolvedValueOnce(response);
    vi.stubGlobal('fetch', fetched);
    return fetched;
}

describe('tabs kept on the server', () => {
    afterEach(() => { vi.unstubAllGlobals(); });

    it('saves a tab and answers its id', async () => {
        const fetched = answering(Response.json({ id: 'a1' }, { status: 201 }));
        expect(await httpLibrary().save('Riff', tab)).toBe('a1');
        expect(fetched).toHaveBeenCalledWith('/api/tabs', expect.objectContaining({ method: 'POST', body: JSON.stringify({ name: 'Riff', ...tab }) }));
    });

    it('fails on a refusal', async () => {
        answering(new Response(null, { status: 422 }));
        await expect(httpLibrary().correct('a1', tab)).rejects.toEqual(new ApiError(422));
    });

    it('lets a small correction finish while the page closes, and sends a long one without that promise', async () => {
        const fetched = answering(new Response(null, { status: 204 }), new Response(null, { status: 204 }));
        const note = { start: 0, end: 1, string: 6, fret: 0, palmMuted: false, bend: 0, confidence: 1 };
        await httpLibrary().correct('a1', tab);
        await httpLibrary().correct('a1', { ...tab, notes: Array.from({ length: 2000 }, () => note) });
        expect(fetched.mock.calls.map(([, options]) => options?.keepalive)).toEqual([true, false]);
    });
});
