<script setup lang="ts">
import { Mic, Square } from '@lucide/vue';
import { computed } from 'vue';
import type { Practice } from '../../../application/usePractice.ts';
import type { Player } from '../../../application/usePlayer.ts';
import type { Tab } from '../../../domain/engine/contract.ts';
import BaseButton from '../ui/BaseButton.vue';
import InputLevel from '../ui/InputLevel.vue';
import InputSelect from '../ui/InputSelect.vue';
import TakeResult from './TakeResult.vue';

const props = defineProps<{ practice: Practice; player: Player; tab: Tab; hasRecording: boolean }>();
const { phase, leadIn, marks, take, level, problem } = props.practice;
const { muted, loop } = props.player;

const busy = computed(() => phase.value === 'opening' || phase.value === 'judging');
const live = computed(() => phase.value === 'countIn' || phase.value === 'listening');
</script>

<template>
    <section class="practice" :aria-label="$t('practice.title')">
        <div class="row">
            <BaseButton v-if="live" variant="primary" @click="practice.stop()"><Square size="1.125rem" aria-hidden="true" />{{ $t('practice.stop') }}</BaseButton>
            <BaseButton v-else variant="primary" :disabled="busy" @click="practice.start()"><Mic size="1.125rem" aria-hidden="true" />{{ loop ? $t('practice.startLoop') : $t('practice.start') }}</BaseButton>
            <template v-if="!live">
                <InputSelect />
                <BaseButton v-if="hasRecording" :pressed="!muted" @click="muted = !muted">{{ $t('practice.withRecording') }}</BaseButton>
            </template>
            <InputLevel v-else :level="level" />
            <strong role="status">
                <template v-if="phase === 'countIn'">{{ $t('practice.countIn', { count: Math.ceil(leadIn) }) }}</template>
                <template v-else-if="phase === 'listening'">{{ $t('practice.listening', { count: marks.size }) }}</template>
                <template v-else-if="phase === 'judging'">{{ $t('practice.judging') }}</template>
            </strong>
        </div>
        <p v-if="problem" class="refused" role="alert">{{ $t(`common.microphone.${problem}`) }}</p>
        <p v-if="phase === 'idle'" class="muted">{{ hasRecording && !muted ? $t('practice.headphones') : $t('practice.hint') }}</p>
        <TakeResult v-if="take" :take="take" :tab="tab" @seek="player.seek($event)" />
    </section>
</template>

<style scoped>
.practice { display: grid; gap: var(--space-4); }
</style>
