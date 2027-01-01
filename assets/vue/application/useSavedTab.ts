import { onScopeDispose, ref, watch, type Ref, type ShallowRef } from 'vue';
import type { Tab } from '../domain/engine/contract.ts';
import { readStored, writeStored } from '../infrastructure/storage.ts';
import { useServices } from './services.ts';

export type SaveStatus = 'unsaved' | 'saving' | 'saved' | 'failed';

const PENDING = 'pending';
const QUIET_MS = 600;

const isPending = (value: unknown): value is { name: string; tab: Tab } =>
    typeof value === 'object' && value !== null && 'name' in value && 'tab' in value;

export function useSavedTab(tab: ShallowRef<Tab>, name: Ref<string>, id: Ref<string | null>) {
    const { library, site } = useServices();
    const status = ref<SaveStatus>('unsaved');
    let timer: ReturnType<typeof setTimeout> | undefined;
    let kept = { tab: tab.value, name: name.value };

    async function attempt(work: () => Promise<void>): Promise<void> {
        status.value = 'saving';
        try {
            await work();
            status.value = 'saved';
        } catch {
            status.value = 'failed';
        }
    }

    function keepNow(): void {
        clearTimeout(timer);
        const saved = id.value;
        const next = { tab: tab.value, name: name.value };
        if (saved === null || (next.tab === kept.tab && next.name === kept.name)) return;
        void attempt(async () => {
            if (next.tab !== kept.tab) await library.correct(saved, next.tab);
            if (next.name !== kept.name && next.name.trim() !== '') await library.rename(saved, next.name.trim());
            kept = next;
        });
    }

    function keepAfterPause(): void {
        clearTimeout(timer);
        timer = setTimeout(() => {
            if (status.value === 'saving') keepAfterPause();
            else keepNow();
        }, QUIET_MS);
    }

    async function save(): Promise<void> {
        if (id.value !== null) {
            keepNow();
            return;
        }
        if (site.signIn !== null && site.account === null) {
            if (writeStored(PENDING, { name: name.value, tab: tab.value })) site.visit(site.signIn);
            else status.value = 'failed';
            return;
        }
        await attempt(async () => {
            const made = { tab: tab.value, name: name.value };
            const address = await library.save(made.name, made.tab);
            id.value = address;
            kept = made;
            history.replaceState(history.state, '', site.tab(address));
        });
    }

    async function resume(): Promise<void> {
        const pending = readStored(PENDING);
        if (site.account === null || !isPending(pending)) return;
        await attempt(async () => {
            const made = await library.save(pending.name, pending.tab);
            writeStored(PENDING, null);
            site.visit(site.tab(made));
        });
    }

    function opened(): void {
        kept = { tab: tab.value, name: name.value };
        status.value = 'saved';
    }

    watch([tab, name, id], () => {
        if (id.value !== null) keepAfterPause();
    });

    window.addEventListener('pagehide', keepNow);
    onScopeDispose(() => {
        window.removeEventListener('pagehide', keepNow);
        keepNow();
    });

    return { status, save, resume, opened };
}
