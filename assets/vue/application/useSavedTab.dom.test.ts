import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, effectScope, nextTick, ref, shallowRef } from 'vue';
import type { Tab } from '../domain/engine/contract.ts';
import { STANDARD_TUNING } from '../domain/tab.ts';
import { localLibrary } from '../infrastructure/localLibrary.ts';
import { writeStored } from '../infrastructure/storage.ts';
import { provideServices, type Site } from './services.ts';
import { useSavedTab } from './useSavedTab.ts';

const empty: Tab = { tuning: STANDARD_TUNING, notes: [] };
const dropD = [64, 59, 55, 50, 45, 38];
const visit = vi.fn();
const site: Site = { home: '#new', tabs: '#tabs', tab: (id) => `#tab-${id}`, signIn: null, account: null, setLanguage: () => {}, visit };

const saving = (over: Partial<Site> = {}) => {
    const library = localLibrary();
    const app = createApp({});
    provideServices(app, { library, site: { ...site, ...over }, engine: { transcriber: { transcribe: vi.fn() }, coach: { judge: vi.fn(), listen: vi.fn() }, usesTrainedModel: () => Promise.resolve(true) } });
    const scope = effectScope();
    const tab = shallowRef(empty);
    const name = ref('Riff');
    const id = ref<string | null>(null);
    const saved = app.runWithContext(() => scope.run(() => useSavedTab(tab, name, id)));
    if (!saved) throw new Error();
    return { library, tab, name, id, saved, scope };
};

describe('saving a tab', () => {
    beforeEach(() => {
        writeStored('tabs', null);
        writeStored('pending', null);
        visit.mockClear();
        vi.useFakeTimers();
    });
    afterEach(() => { vi.useRealTimers(); });

    it('keeps later corrections of a saved tab without asking', async () => {
        const { library, tab, name, id, saved } = saving();
        await saved.save();
        tab.value = { ...empty, tuning: dropD };
        name.value = 'Verse';
        await nextTick();
        await vi.advanceTimersByTimeAsync(700);
        expect(await library.open(id.value ?? '')).toMatchObject({ name: 'Verse', tab: { tuning: dropD } });
        expect(saved.status.value).toBe('saved');
    });

    it('sends one correction at a time, so that an older one never lands last', async () => {
        const { library, tab, saved } = saving();
        await saved.save();
        const correct = vi.spyOn(library, 'correct').mockImplementation(() => new Promise((resolve) => { setTimeout(resolve, 2000); }));
        tab.value = { ...empty, tuning: dropD };
        await vi.advanceTimersByTimeAsync(700);
        tab.value = empty;
        await vi.advanceTimersByTimeAsync(1500);
        expect(correct).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(1500);
        expect(correct).toHaveBeenLastCalledWith(expect.anything(), empty);
    });

    it('keeps a correction made during the first save', async () => {
        const { library, tab, id, saved } = saving();
        const first = saved.save();
        tab.value = { ...empty, tuning: dropD };
        await first;
        await vi.advanceTimersByTimeAsync(700);
        expect((await library.open(id.value ?? '')).tab.tuning).toEqual(dropD);
    });

    it('loses no correction when the page is left at once', async () => {
        const { library, tab, id, saved, scope } = saving();
        await saved.save();
        tab.value = { ...empty, tuning: dropD };
        await nextTick();
        scope.stop();
        await vi.advanceTimersByTimeAsync(0);
        expect((await library.open(id.value ?? '')).tab.tuning).toEqual(dropD);
    });

    it('sends a visitor to sign in and saves once on return', async () => {
        const signedOut = saving({ signIn: '/login' });
        await signedOut.saved.save();
        expect(visit).toHaveBeenCalledWith('/login');
        expect(await signedOut.library.list()).toHaveLength(0);
        const back = saving({ signIn: '/login', account: { email: 'a@b.test', signOut: () => {} } });
        await back.saved.resume();
        const cards = await back.library.list();
        expect(cards).toMatchObject([{ name: 'Riff' }]);
        expect(visit).toHaveBeenLastCalledWith(`#tab-${cards[0]?.id}`);
        await back.saved.resume();
        expect(await back.library.list()).toHaveLength(1);
    });
});
