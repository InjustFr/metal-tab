<script setup lang="ts">
import { Pause, Play, Repeat, SkipBack, X } from '@lucide/vue';
import { computed } from 'vue';
import type { Player } from '../../../application/usePlayer.ts';
import { clock } from '../../../domain/clock.ts';
import BaseButton from '../ui/BaseButton.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseSlider from '../ui/BaseSlider.vue';

const props = defineProps<{ player: Player; locked: boolean }>();
const { time, playing, speed, duration, loop } = props.player;

const SPEEDS = [0.25, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((value) => ({ value: String(value), label: `${Math.round(value * 100)} %` }));
const chosenSpeed = computed({ get: () => String(speed.value), set: (value) => { speed.value = Number(value); } });
const position = computed({ get: () => time.value, set: (value) => props.player.seek(value) });

const toggle = (): void => { if (playing.value) props.player.pause(); else void props.player.play(); };
const loopFrom = (): void => { loop.value = { start: time.value, end: loop.value && loop.value.end > time.value ? loop.value.end : duration.value }; };
const loopTo = (): void => { loop.value = { start: loop.value && loop.value.start < time.value ? loop.value.start : 0, end: time.value }; };
</script>

<template>
    <div class="transport" role="group" :aria-label="$t('tab.transport')">
        <BaseButton :label="$t('tab.toStart')" :disabled="locked" @click="player.seek(loop?.start ?? 0)"><SkipBack size="1.25rem" aria-hidden="true" /></BaseButton>
        <BaseButton variant="primary" :label="playing ? $t('tab.pause') : $t('tab.play')" :disabled="locked" @click="toggle">
            <Pause v-if="playing" size="1.5rem" aria-hidden="true" /><Play v-else size="1.5rem" aria-hidden="true" />
        </BaseButton>
        <div class="transport__position">
            <BaseSlider v-model="position" :label="$t('tab.position')" :max="duration" :step="0.1" :text="clock(time)" :disabled="locked" />
            <span class="tabular muted">{{ clock(time) }} / {{ clock(duration) }}</span>
        </div>
        <BaseSelect v-model="chosenSpeed" :label="$t('tab.speed')" :options="SPEEDS" :disabled="locked" />
        <div class="row">
            <BaseButton :disabled="locked" @click="loopFrom"><Repeat size="1.125rem" aria-hidden="true" />{{ $t('tab.loopFrom') }}</BaseButton>
            <BaseButton :disabled="locked" @click="loopTo">{{ $t('tab.loopTo') }}</BaseButton>
            <BaseButton v-if="loop" variant="quiet" :disabled="locked" @click="loop = null"><X size="1.125rem" aria-hidden="true" />{{ $t('tab.loopClear') }}</BaseButton>
        </div>
    </div>
</template>

<style scoped>
.transport { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2) var(--space-3); }
.transport__position { display: flex; flex: 1 1 16rem; align-items: center; gap: var(--space-3); min-width: 0; white-space: nowrap; }
</style>
