<script setup lang="ts">
import { Minus, Plus, Trash2, Undo2 } from '@lucide/vue';
import { computed } from 'vue';
import type { TabEditor } from '../../../application/useTabEditor.ts';
import type { Tuning } from '../../../domain/engine/contract.ts';
import { clock } from '../../../domain/clock.ts';
import { pitchName } from '../../../domain/noteNames.ts';
import { pitchOf, samePitchOn } from '../../../domain/tab.ts';
import { bendLabel, LOW_CONFIDENCE } from '../../../domain/tabLayout.ts';
import BaseButton from '../ui/BaseButton.vue';
import BaseSelect from '../ui/BaseSelect.vue';

const props = defineProps<{ editor: TabEditor; tuning: Tuning; now: number }>();
const { selectedNote: note, refusal, canUndo } = props.editor;

const NUDGE = 0.01;
const BENDS = [0, 0.5, 1, 1.5, 2, 3, 4];

const nearer = computed(() => note.value && samePitchOn(props.tuning, note.value, note.value.string - 1));
const further = computed(() => note.value && samePitchOn(props.tuning, note.value, note.value.string + 1));
const bend = computed({ get: () => String(note.value?.bend ?? 0), set: (value) => props.editor.change({ bend: Number(value) }) });

const moveTo = (string: number, fret: number | null): void => { if (fret !== null) props.editor.change({ string, fret }); };
const nudge = (seconds: number): void => { if (note.value) props.editor.change({ start: note.value.start + seconds, end: note.value.end + seconds }); };
</script>

<template>
    <section class="editor" :aria-label="$t('tab.editor')">
        <div class="row">
            <BaseButton @click="editor.add(now)"><Plus size="1.125rem" aria-hidden="true" />{{ $t('tab.addNote') }}</BaseButton>
            <BaseButton :disabled="!canUndo" @click="editor.undo()"><Undo2 size="1.125rem" aria-hidden="true" />{{ $t('tab.undo') }}</BaseButton>
        </div>
        <p v-if="!note" class="muted">{{ $t('tab.pickNote') }}</p>
        <template v-else>
            <p class="tabular">
                <strong>{{ $t('tab.noteIs', { pitch: pitchName(pitchOf(tuning, note)), string: note.string, fret: note.fret, time: clock(note.start) }) }}</strong>
                <span v-if="note.confidence < LOW_CONFIDENCE">{{ ' ' + $t('tab.unsureNote') }}</span>
            </p>
            <div class="row">
                <span class="editor__step">
                    <BaseButton :label="$t('tab.fretDown')" :disabled="note.fret === 0" @click="editor.change({ fret: note.fret - 1 })"><Minus size="1.25rem" aria-hidden="true" /></BaseButton>
                    <span class="tabular">{{ $t('tab.fret', { fret: note.fret }) }}</span>
                    <BaseButton :label="$t('tab.fretUp')" @click="editor.change({ fret: note.fret + 1 })"><Plus size="1.25rem" aria-hidden="true" /></BaseButton>
                </span>
                <BaseButton :disabled="nearer === null" @click="moveTo(note.string - 1, nearer)">{{ $t('tab.thinner') }}</BaseButton>
                <BaseButton :disabled="further === null" @click="moveTo(note.string + 1, further)">{{ $t('tab.thicker') }}</BaseButton>
                <BaseButton :pressed="note.palmMuted" @click="editor.change({ palmMuted: !note.palmMuted })">{{ $t('tab.palmMute') }}</BaseButton>
                <BaseSelect v-model="bend" :label="$t('tab.bend')" :options="BENDS.map((value) => ({ value: String(value), label: value === 0 ? $t('tab.noBend') : $t('tab.bendOf', { size: bendLabel(value) }) }))" />
                <BaseButton @click="nudge(-NUDGE)">{{ $t('tab.sooner') }}</BaseButton>
                <BaseButton @click="nudge(NUDGE)">{{ $t('tab.later') }}</BaseButton>
                <BaseButton @click="editor.remove()"><Trash2 size="1.125rem" aria-hidden="true" />{{ $t('tab.removeNote') }}</BaseButton>
            </div>
        </template>
        <p class="refused" role="status">{{ refusal ? $t(`tab.refusal.${refusal}`) : '' }}</p>
    </section>
</template>

<style scoped>
.editor { display: grid; gap: var(--space-3); }
.editor__step { display: inline-flex; align-items: center; gap: var(--space-2); }
</style>
