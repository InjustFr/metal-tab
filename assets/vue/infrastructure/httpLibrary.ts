import type { PastTake, SavedTab, TabCard, TabLibrary } from '../domain/library.ts';
import { send } from './http.ts';

const TABS = '/api/tabs';
const at = (id: string): string => `${TABS}/${encodeURIComponent(id)}`;

export const httpLibrary = (): TabLibrary => ({
    list: async () => await send('GET', TABS) as TabCard[],
    open: async (id) => await send('GET', at(id)) as SavedTab,
    save: async (name, tab) => (await send('POST', TABS, { name, ...tab }) as { id: string }).id,
    correct: async (id, tab) => { await send('PUT', at(id), tab); },
    rename: async (id, name) => { await send('PUT', `${at(id)}/name`, { name }); },
    remove: async (id) => { await send('DELETE', at(id)); },
    recordTake: async (id, take) => { await send('POST', `${at(id)}/takes`, take); },
    takes: async (id) => await send('GET', `${at(id)}/takes`) as PastTake[],
});
