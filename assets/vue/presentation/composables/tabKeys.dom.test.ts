import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { effectScope, shallowRef, type EffectScope } from 'vue';
import { usePlayer } from '../../application/usePlayer.ts';
import { useTabEditor } from '../../application/useTabEditor.ts';
import type { Tab } from '../../domain/engine/contract.ts';
import { STANDARD_TUNING } from '../../domain/tab.ts';
import { tabKeys } from './tabKeys.ts';

const note = (start: number) => ({ start, end: start + 0.5, string: 6, fret: 7, palmMuted: false, bend: 0, confidence: 1 });
let scope: EffectScope;

const desk = (canEdit = true) => {
    const made = scope.run(() => {
        const tab = shallowRef<Tab>({ tuning: STANDARD_TUNING, notes: [note(0), note(1)] });
        const player = usePlayer();
        player.load(null, 3);
        const editor = useTabEditor(tab);
        const handle = tabKeys(tab, player, editor, () => canEdit);
        const type = (...keys: string[]) => keys.forEach((key) => handle(new KeyboardEvent('keydown', { key })));
        return { tab, player, editor, type };
    });
    if (!made) throw new Error();
    return made;
};

describe('keys on the tab', () => {
    beforeEach(() => { scope = effectScope(); });
    afterEach(() => scope.stop());

    it('walks from note to note and follows with the playhead', () => {
        const { editor, player, type } = desk();
        type('ArrowRight');
        expect(editor.selected.value).toBe(0);
        type('ArrowRight', 'ArrowRight');
        expect(editor.selected.value).toBe(1);
        expect(player.time.value).toBe(1);
    });

    it('writes two-digit frets, then starts again past the neck', () => {
        const { tab, type } = desk();
        type('ArrowRight', '1', '2');
        expect(tab.value.notes[0]?.fret).toBe(12);
        type('5');
        expect(tab.value.notes[0]?.fret).toBe(5);
    });

    it('moves a note to the next string and keeps its pitch', () => {
        const { tab, type } = desk();
        type('ArrowRight', 'ArrowUp');
        expect(tab.value.notes[0]).toMatchObject({ string: 5, fret: 2 });
    });

    it('changes nothing while practising', () => {
        const { tab, type } = desk(false);
        type('ArrowRight', '1', 'Delete', 'p');
        expect(tab.value.notes[0]).toMatchObject({ fret: 7, palmMuted: false });
    });
});
