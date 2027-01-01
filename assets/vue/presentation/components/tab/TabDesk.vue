<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useServices } from '../../../application/services.ts';
import { usePlayer } from '../../../application/usePlayer.ts';
import { usePractice } from '../../../application/usePractice.ts';
import { useSavedTab } from '../../../application/useSavedTab.ts';
import { useTabEditor } from '../../../application/useTabEditor.ts';
import { attachRecording, type Recording } from '../../../application/attachRecording.ts';
import type { NoteMark, Tab } from '../../../domain/engine/contract.ts';
import type { PastTake, PlayedTake } from '../../../domain/library.ts';
import { tabText } from '../../../domain/tabText.ts';
import { tabKeys } from '../../composables/tabKeys.ts';
import { tuningKey, tuningOf, tuningOptions } from '../../composables/tuningOptions.ts';
import PastTakes from '../practice/PastTakes.vue';
import PracticePanel from '../practice/PracticePanel.vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import NoteEditor from './NoteEditor.vue';
import TabCanvas from './TabCanvas.vue';
import TextExport from './TextExport.vue';
import TransportBar from './TransportBar.vue';

type Mode = 'correct' | 'practise' | 'text';

const props = defineProps<{ savedId: string | null; initialName: string; initialTab: Tab; recording: Recording | null }>();
const { engine, library, site } = useServices();

const MODES: readonly Mode[] = ['correct', 'practise', 'text'];
const NO_MARKS: ReadonlyMap<number, NoteMark> = new Map();

const tab = shallowRef(props.initialTab);
const name = ref(props.initialName);
const id = ref(props.savedId);
const mode = ref<Mode>('correct');
const sound = shallowRef(props.recording);
const takes = shallowRef<readonly PastTake[]>([]);
const failure = ref<'recording' | 'takes' | null>(null);
const picker = useTemplateRef<HTMLInputElement>('picker');

const player = usePlayer();
const editor = useTabEditor(tab);
const saved = useSavedTab(tab, name, id);
const practice = usePractice(engine.coach, player, () => tab.value, (take) => void keepTake(take));
const keys = tabKeys(tab, player, editor, () => mode.value === 'correct');
const { time, loop } = player;
const { selected } = editor;
const { status } = saved;

const live = computed(() => practice.phase.value === 'opening' || practice.phase.value === 'countIn' || practice.phase.value === 'listening' || practice.phase.value === 'judging');
const now = computed(() => time.value - practice.leadIn.value * player.speed.value);
const practising = computed(() => mode.value === 'practise');
const tuning = computed({ get: () => tuningKey(tab.value.tuning), set: (key) => { editor.setTuning(tuningOf(key) ?? tab.value.tuning); } });

async function loadTakes(): Promise<void> {
    if (id.value === null) return;
    try {
        const past = await library.takes(id.value);
        takes.value = past;
    } catch {
        failure.value = 'takes';
    }
}

async function keepTake(take: PlayedTake): Promise<void> {
    if (id.value === null) return;
    failure.value = null;
    try {
        await library.recordTake(id.value, take);
        await loadTakes();
    } catch {
        failure.value = 'takes';
    }
}

async function attach(): Promise<void> {
    const file = picker.value?.files?.[0];
    if (!file) return;
    failure.value = null;
    const read = await attachRecording(file);
    if (read) sound.value = read;
    else failure.value = 'recording';
}

const lastNote = (): number => tab.value.notes.reduce((latest, { end }) => Math.max(latest, end), 0) + 1;

watch(sound, (recording) => player.load(recording?.sound ?? null, recording?.duration ?? lastNote()), { immediate: true });
onMounted(() => {
    if (id.value !== null) saved.opened();
    void loadTakes();
});
</script>

<template>
    <div class="desk">
        <div class="desk__head row">
            <h1 class="sr-only">{{ name }}</h1>
            <input v-model="name" class="desk__name" :aria-label="$t('tab.name')" maxlength="120">
            <BaseSelect v-model="tuning" :label="$t('tab.tuning')" :options="tuningOptions(tab.tuning)" :disabled="live" />
            <BaseButton v-if="status !== 'saved'" variant="primary" :disabled="status === 'saving' || name.trim() === ''" @click="saved.save()">{{ site.signIn && !site.account ? $t('tab.signInToSave') : $t('tab.save') }}</BaseButton>
            <span role="status" :class="{ refused: status === 'failed' }">{{ status === 'unsaved' ? '' : $t(`tab.status.${status}`) }}</span>
        </div>
        <TabCanvas
            class="desk__staff"
            :tab="tab"
            :now="now"
            :loop="loop"
            :selected="practising ? null : selected"
            :marks="practising ? practice.marks.value : NO_MARKS"
            :extras="practising ? practice.take.value?.extras ?? [] : []"
            :label="$t('tab.staff', { notes: tab.notes.length })"
            @seek="live || player.seek($event)"
            @pick="live || editor.select($event)"
            @keydown="live || keys($event)"
        />
        <TransportBar :player="player" :locked="live" />
        <div v-if="!sound" class="row">
            <BaseButton @click="picker?.click()">{{ $t('tab.attach') }}</BaseButton>
            <span class="muted">{{ $t('tab.silent') }}</span>
            <input ref="picker" type="file" accept="audio/*" hidden @change="attach">
        </div>
        <p v-if="failure" class="refused" role="alert">{{ $t(`tab.failure.${failure}`) }}</p>
        <div class="row" role="group" :aria-label="$t('tab.mode')">
            <BaseButton v-for="choice in MODES" :key="choice" :pressed="mode === choice" :disabled="live" @click="mode = choice">{{ $t(`tab.modes.${choice}`) }}</BaseButton>
        </div>
        <NoteEditor v-if="mode === 'correct'" :editor="editor" :tuning="tab.tuning" :now="time" />
        <template v-else-if="mode === 'practise'">
            <PracticePanel :practice="practice" :player="player" :tab="tab" :has-recording="sound !== null" />
            <PastTakes v-if="takes.length > 0" :takes="takes" />
        </template>
        <TextExport v-else :text="tabText(tab)" />
    </div>
</template>

<style scoped>
.desk { display: grid; gap: var(--space-4); min-width: 0; }
.desk > * { min-width: 0; }
.desk__name { flex: 1 1 14rem; min-width: 0; min-height: var(--target); padding: 0; border: none; border-bottom: 0.0625rem solid var(--color-line); background: none; font-size: var(--font-size-lg); font-stretch: 125%; font-weight: 700; }
.desk__name:hover { border-color: var(--color-edge); }
.desk__staff { width: 100vw; margin-left: calc(50% - 50vw); }
</style>
