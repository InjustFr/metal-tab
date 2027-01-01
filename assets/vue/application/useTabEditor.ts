import { computed, ref, shallowRef, type ShallowRef } from 'vue';
import type { Tab, Tuning } from '../domain/engine/contract.ts';
import { addNote, correctNote, removeNote, retune, TabRefusal, type NoteChange, type RefusalReason } from '../domain/tab.ts';

const NEW_NOTE_SECONDS = 0.2;

export type TabEditor = ReturnType<typeof useTabEditor>;

export function useTabEditor(tab: ShallowRef<Tab>) {
    const selected = ref<number | null>(null);
    const refusal = ref<RefusalReason | null>(null);
    const history = shallowRef<readonly Tab[]>([]);

    const selectedNote = computed(() => (selected.value === null ? null : tab.value.notes[selected.value] ?? null));
    const canUndo = computed(() => history.value.length > 0);

    function attempt(change: (current: Tab) => Tab): boolean {
        refusal.value = null;
        const before = tab.value;
        try {
            const after = change(before);
            if (after === before) return false;
            tab.value = after;
            history.value = [...history.value, before];
            return true;
        } catch (error) {
            if (!(error instanceof TabRefusal)) throw error;
            refusal.value = error.reason;
            return false;
        }
    }

    function select(index: number | null): void {
        refusal.value = null;
        selected.value = index;
    }

    const selectNew = (known: readonly unknown[]): void => {
        selected.value = tab.value.notes.findIndex((note) => !known.includes(note));
    };

    function change(patch: NoteChange): void {
        const index = selected.value;
        const known = tab.value.notes;
        if (index !== null && attempt((current) => correctNote(current, index, patch))) selectNew(known);
    }

    function add(start: number): void {
        const known = tab.value.notes;
        const string = selectedNote.value?.string ?? tab.value.tuning.length;
        if (attempt((current) => addNote(current, { start, end: start + NEW_NOTE_SECONDS, string, fret: 0, palmMuted: false, bend: 0, confidence: 1 }))) selectNew(known);
    }

    function remove(): void {
        const index = selected.value;
        if (index !== null && attempt((current) => removeNote(current, index))) selected.value = null;
    }

    function undo(): void {
        const previous = history.value.at(-1);
        if (!previous) return;
        history.value = history.value.slice(0, -1);
        tab.value = previous;
        select(null);
    }

    const setTuning = (tuning: Tuning): boolean => attempt((current) => retune(current, tuning));

    return { selected, selectedNote, refusal, canUndo, select, change, add, remove, undo, setTuning };
}
