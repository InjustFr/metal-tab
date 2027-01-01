import type { Tab } from '../domain/engine/contract.ts';
import type { PastTake, TabLibrary } from '../domain/library.ts';
import { summarize } from '../domain/takeSummary.ts';
import { readStored, writeStored } from './storage.ts';

const KEY = 'tabs';

interface StoredTab {
    readonly id: string;
    readonly name: string;
    readonly tab: Tab;
    readonly updatedAt: string;
    readonly takes: readonly PastTake[];
}

const isStoredTab = (value: unknown): value is StoredTab =>
    typeof value === 'object' && value !== null && 'id' in value && 'tab' in value && 'takes' in value;

const stored = (): StoredTab[] => {
    const value = readStored(KEY);
    return Array.isArray(value) ? value.filter(isStoredTab) : [];
};

const later = (work: () => void): Promise<void> => Promise.resolve().then(work);
const now = (): string => new Date().toISOString();

export function localLibrary(): TabLibrary {
    let tabs = stored();

    const find = (id: string): StoredTab => {
        const found = tabs.find((tab) => tab.id === id);
        if (!found) throw new Error('notFound');
        return found;
    };

    const keep = (next: StoredTab[]): void => {
        tabs = next;
        writeStored(KEY, tabs);
    };

    const change = (id: string, patch: Partial<StoredTab>): void => {
        const changed = { ...find(id), ...patch };
        keep(tabs.map((tab) => (tab.id === id ? changed : tab)));
    };

    return {
        list: () => Promise.resolve(tabs.map(({ id, name, tab, updatedAt }) => ({ id, name, tuning: tab.tuning, noteCount: tab.notes.length, updatedAt }))),
        open: async (id) => {
            const { name, tab } = await Promise.resolve(id).then(find);
            return { id, name, tab };
        },
        save: (name, tab) => {
            const id = crypto.randomUUID();
            keep([{ id, name, tab, updatedAt: now(), takes: [] }, ...tabs]);
            return Promise.resolve(id);
        },
        correct: (id, tab) => later(() => change(id, { tab, updatedAt: now() })),
        rename: (id, name) => later(() => change(id, { name })),
        remove: (id) => later(() => keep(tabs.filter((tab) => tab.id !== id))),
        recordTake: (id, take) => later(() => {
            const past = { id: crypto.randomUUID(), playedAt: now(), speed: take.speed, summary: summarize(take) };
            change(id, { takes: [past, ...find(id).takes] });
        }),
        takes: (id) => Promise.resolve(id).then((wanted) => find(wanted).takes),
    };
}
