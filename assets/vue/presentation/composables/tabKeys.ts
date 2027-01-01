import type { ShallowRef } from 'vue';
import type { Player } from '../../application/usePlayer.ts';
import type { TabEditor } from '../../application/useTabEditor.ts';
import type { Tab } from '../../domain/engine/contract.ts';
import { HIGHEST_FRET, samePitchOn } from '../../domain/tab.ts';

const SAME_MOMENT = 0.001;

export function tabKeys(tab: ShallowRef<Tab>, player: Player, editor: TabEditor, canEdit: () => boolean) {
    let typed = '';
    let typedFor: number | null = null;

    function step(towards: -1 | 1): void {
        const { notes } = tab.value;
        const from = editor.selected.value ?? (towards === 1
            ? notes.findLastIndex(({ start }) => start < player.time.value - SAME_MOMENT)
            : notes.findIndex(({ start }) => start >= player.time.value - SAME_MOMENT));
        const index = Math.min(notes.length - 1, Math.max(0, from + towards));
        const note = notes[index];
        if (!note) return;
        editor.select(index);
        player.seek(note.start);
    }

    function typeFret(digit: string): void {
        const joined = typedFor === editor.selected.value ? typed + digit : digit;
        typed = Number(joined) > HIGHEST_FRET ? digit : joined;
        editor.change({ fret: Number(typed) });
        typedFor = editor.selected.value;
    }

    function shift(by: -1 | 1): void {
        const note = editor.selectedNote.value;
        const fret = note && samePitchOn(tab.value.tuning, note, note.string + by);
        if (note && fret !== null) editor.change({ string: note.string + by, fret });
    }

    const moves: Record<string, () => void> = {
        ' ': () => { if (player.playing.value) player.pause(); else void player.play(); },
        ArrowLeft: () => step(-1),
        ArrowRight: () => step(1),
        Home: () => player.seek(0),
        Escape: () => editor.select(null),
    };
    const edits: Record<string, () => void> = {
        ArrowUp: () => shift(-1),
        ArrowDown: () => shift(1),
        Delete: () => editor.remove(),
        Backspace: () => editor.remove(),
        p: () => { if (editor.selectedNote.value) editor.change({ palmMuted: !editor.selectedNote.value.palmMuted }); },
        n: () => editor.add(player.time.value),
        z: () => editor.undo(),
    };

    return (event: KeyboardEvent): void => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const action = moves[event.key] ?? (canEdit() ? edits[event.key] ?? (/^\d$/.test(event.key) ? () => typeFret(event.key) : undefined) : undefined);
        if (!action) return;
        event.preventDefault();
        action();
    };
}
