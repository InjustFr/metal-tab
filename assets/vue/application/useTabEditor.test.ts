import { describe, expect, it } from 'vitest';
import { shallowRef } from 'vue';
import type { Tab, TabNote } from '../domain/engine/contract.ts';
import { STANDARD_TUNING } from '../domain/tab.ts';
import { useTabEditor } from './useTabEditor.ts';

const note = (start: number, string = 6): TabNote => ({ start, end: start + 0.5, string, fret: 1, palmMuted: false, bend: 0, confidence: 0.4 });
const editing = (...notes: TabNote[]) => {
    const tab = shallowRef<Tab>({ tuning: STANDARD_TUNING, notes });
    return { tab, editor: useTabEditor(tab) };
};

describe('correcting a tab', () => {
    it('keeps the corrected note selected when it changes place in the list', () => {
        const { tab, editor } = editing(note(0), note(1, 5));
        editor.select(0);
        editor.change({ start: 2, end: 2.5 });
        expect(editor.selected.value).toBe(1);
        expect(tab.value.notes[1]?.start).toBe(2);
    });

    it('says why a correction is refused and leaves the tab alone', () => {
        const { tab, editor } = editing(note(0));
        const before = tab.value;
        editor.select(0);
        editor.change({ fret: 40 });
        expect(editor.refusal.value).toBe('outOfNeck');
        expect(tab.value).toBe(before);
        editor.change({ fret: 4 });
        expect(editor.refusal.value).toBeNull();
    });

    it('undoes corrections one by one', () => {
        const { tab, editor } = editing(note(0), note(1));
        editor.select(0);
        editor.remove();
        expect(tab.value.notes).toHaveLength(1);
        editor.undo();
        expect(tab.value.notes).toHaveLength(2);
        expect(editor.canUndo.value).toBe(false);
    });

    it('adds a note on the selected string at the playhead', () => {
        const { tab, editor } = editing(note(0, 5));
        editor.select(0);
        editor.add(3);
        expect(tab.value.notes[1]).toMatchObject({ start: 3, string: 5, fret: 0, confidence: 1 });
        expect(editor.selected.value).toBe(1);
    });
});
