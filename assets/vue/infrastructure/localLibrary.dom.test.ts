import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '../domain/engine/contract.ts';
import { localLibrary } from './localLibrary.ts';
import { writeStored } from './storage.ts';

const tab: Tab = { tuning: [64, 59, 55, 50, 45, 40], notes: [{ start: 0, end: 1, string: 6, fret: 0, palmMuted: false, bend: 0, confidence: 1 }] };

describe('tabs kept in this browser', () => {
    beforeEach(() => { writeStored('tabs', null); });
    afterEach(() => { vi.restoreAllMocks(); });

    it('keeps a saved tab for the next visit', async () => {
        const id = await localLibrary().save('Riff', tab);
        const later = localLibrary();
        expect(await later.open(id)).toEqual({ id, name: 'Riff', tab });
        expect(await later.list()).toMatchObject([{ id, name: 'Riff', noteCount: 1 }]);
    });

    it('corrects, renames and removes one tab only', async () => {
        const library = localLibrary();
        const id = await library.save('Riff', tab);
        const other = await library.save('Other', tab);
        await library.correct(id, { ...tab, notes: [] });
        await library.rename(id, 'Verse');
        expect(await library.open(id)).toMatchObject({ name: 'Verse', tab: { notes: [] } });
        await library.remove(id);
        expect((await library.list()).map((card) => card.id)).toEqual([other]);
        await expect(library.open(id)).rejects.toThrow();
    });

    it('lists the takes of a tab, latest first, with their summary', async () => {
        const library = localLibrary();
        const id = await library.save('Riff', tab);
        await library.recordTake(id, { latency: 0, speed: 0.5, extras: [], marks: [] });
        await library.recordTake(id, { latency: 0, speed: 1, extras: [], marks: [{ noteIndex: 0, mark: 'right', unsure: false, deviationMs: 1, heardPitch: 40, heardString: 6, confidence: 1 }] });
        expect(await library.takes(id)).toMatchObject([{ speed: 1, summary: { right: 1, share: 1 } }, { speed: 0.5 }]);
    });

    it('still works for this visit when the browser refuses to store', async () => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException(); });
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException(); });
        const library = localLibrary();
        const id = await library.save('Riff', tab);
        expect(await library.list()).toMatchObject([{ id }]);
    });
});
