<script setup lang="ts">
import { FileAudio, Mic, Square } from '@lucide/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRecorder } from '../../../application/useRecorder.ts';
import { useTranscription } from '../../../application/useTranscription.ts';
import { clock } from '../../../domain/clock.ts';
import type { Tab } from '../../../domain/engine/contract.ts';
import { tuningKey, tuningOptions, tuningOf, DETECTED } from '../../composables/tuningOptions.ts';
import type { Recording } from '../../../application/attachRecording.ts';
import BaseButton from '../ui/BaseButton.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import InputLevel from '../ui/InputLevel.vue';
import InputSelect from '../ui/InputSelect.vue';

const emit = defineEmits<{ tab: [tab: Tab, recording: Recording] }>();
const { t } = useI18n();
const picker = useTemplateRef<HTMLInputElement>('picker');
const tuning = ref(DETECTED);
const answer = ref(DETECTED);
const over = ref(false);

const { progress, problem, current, proposed, untrained, transcribe, transcribeFile, confirmTuning } = useTranscription((tab, recording) => emit('tab', tab, recording));
const { problem: microphoneProblem, level, recording, opening, seconds, start, stop } = useRecorder((made) => void transcribe(made, tuningOf(tuning.value)), () => t('transcribe.takeName'));

const working = computed(() => progress.value !== null);
const percent = computed(() => Math.round((progress.value ?? 0) * 100));
const options = computed(() => [{ value: DETECTED, label: t('transcribe.detectTuning') }, ...tuningOptions(null)]);

const found = computed(() => proposed.value?.tab.tuning ?? null);
const agrees = computed(() => found.value !== null && answer.value === tuningKey(found.value));

watch(found, (heard) => { if (heard) answer.value = tuningKey(heard); });

function confirm(): void {
    const chosen = tuningOf(answer.value);
    if (!chosen) return;
    tuning.value = answer.value;
    void confirmTuning(chosen);
}

const use = (file: File | undefined): void => { if (file && !working.value && !recording.value) void transcribeFile(file, tuningOf(tuning.value)); };

function choose(): void {
    use(picker.value?.files?.[0]);
    if (picker.value) picker.value.value = '';
}

function drop(event: DragEvent): void {
    over.value = false;
    use(event.dataTransfer?.files[0]);
}
</script>

<template>
    <section class="transcribe">
        <h1>{{ $t('transcribe.title') }}</h1>
        <p>{{ $t('transcribe.lead') }}</p>
        <div :class="['drop', { 'drop--over': over }]" @dragover.prevent="over = true" @dragleave="over = false" @drop.prevent="drop">
            <span class="drop__strings" aria-hidden="true"><i v-for="string in 6" :key="string" class="drop__string" /></span>
            <div v-if="working" class="drop__progress" role="progressbar" :aria-label="$t('transcribe.working')" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="percent">
                <span class="drop__head" :style="{ transform: `translateX(${percent}%)` }" />
            </div>
            <div class="drop__body row">
                <strong v-if="working" class="drop__label tabular" role="status">{{ $t('transcribe.progress', { percent }) }}</strong>
                <template v-else-if="recording">
                    <BaseButton variant="primary" @click="stop"><Square size="1.125rem" aria-hidden="true" />{{ $t('transcribe.stopRecording') }}</BaseButton>
                    <span class="drop__label tabular">{{ $t('transcribe.recording', { time: clock(seconds) }) }}</span>
                    <InputLevel :level="level" />
                </template>
                <div v-else-if="proposed" class="drop__question">
                    <strong class="drop__label" role="status">{{ $t('transcribe.confirmTuning') }}</strong>
                    <span>{{ $t('transcribe.whyConfirm') }}</span>
                    <div class="row">
                        <BaseSelect v-model="answer" :label="$t('tab.tuning')" :options="tuningOptions(found)" />
                        <BaseButton variant="primary" @click="confirm">{{ $t(agrees ? 'transcribe.openTab' : 'transcribe.writeAgain') }}</BaseButton>
                    </div>
                </div>
                <template v-else>
                    <BaseButton variant="primary" @click="picker?.click()"><FileAudio size="1.25rem" aria-hidden="true" />{{ $t('transcribe.chooseFile') }}</BaseButton>
                    <BaseButton :disabled="opening" @click="start"><Mic size="1.25rem" aria-hidden="true" />{{ $t('transcribe.record') }}</BaseButton>
                    <InputSelect />
                    <span class="drop__label drop__hint">{{ $t('transcribe.dropHere') }}</span>
                </template>
            </div>
            <input ref="picker" type="file" accept="audio/*" hidden @change="choose">
        </div>
        <p v-if="problem" class="refused" role="alert">
            {{ $t(`transcribe.problem.${problem}`) }}
            <BaseButton v-if="current && problem === 'failed'" @click="transcribe(current, tuningOf(tuning))">{{ $t('common.retry') }}</BaseButton>
        </p>
        <p v-if="microphoneProblem" class="refused" role="alert">{{ $t(`common.microphone.${microphoneProblem}`) }}</p>
        <div v-if="!proposed" class="row">
            <span>{{ $t('tab.tuning') }}</span>
            <BaseSelect v-model="tuning" :label="$t('tab.tuning')" :options="options" :disabled="working" />
        </div>
        <p v-if="untrained" role="status">{{ $t('transcribe.untrained') }}</p>
        <p class="muted">{{ $t('transcribe.private') }}</p>
    </section>
</template>

<style scoped>
.transcribe { display: grid; gap: var(--space-4); }
.drop { position: relative; display: grid; align-items: center; min-height: clamp(16rem, 42vh, 24rem); margin: var(--space-4) 0; }
.drop__strings { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; border-inline: 0.125rem solid var(--color-text); }
.drop__string { display: block; height: 0.0625rem; background: var(--string-plain); }
.drop__string:nth-child(3) { height: 0.09375rem; }
.drop__string:nth-child(4) { height: 0.125rem; background: var(--string-wound); }
.drop__string:nth-child(5) { height: 0.1875rem; background: var(--string-wound); }
.drop__string:nth-child(6) { height: 0.25rem; background: var(--string-wound); }
.drop--over .drop__string { background: var(--color-text); }
.drop__progress { position: absolute; inset: 0; overflow: hidden; }
.drop__head { position: absolute; inset: 0; border-left: 0.1875rem solid var(--color-text); transition: transform 200ms linear; }
.drop__body { position: relative; justify-self: start; margin: 0 var(--space-4); padding: var(--space-3); background: var(--color-ground); }
.drop__label { font-size: var(--font-size-lg); }
.drop__question { display: grid; gap: var(--space-3); max-width: 34rem; }
.drop__hint { color: var(--color-muted); font-size: var(--font-size); }
@media (prefers-reduced-motion: reduce) { .drop__head { transition: none; } }
@media (hover: none) { .drop__hint { display: none; } }
</style>
