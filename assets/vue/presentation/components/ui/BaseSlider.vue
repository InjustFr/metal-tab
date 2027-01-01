<script setup lang="ts">
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from 'reka-ui';
import { computed } from 'vue';

const props = defineProps<{ label: string; max: number; step: number; text: string; disabled?: boolean }>();
const model = defineModel<number>({ required: true });
const values = computed(() => [Math.min(model.value, props.max)]);
</script>

<template>
    <SliderRoot :model-value="values" class="slider" :min="0" :max="Math.max(step, max)" :step="step" :disabled="disabled ?? false" @update:model-value="model = $event?.[0] ?? 0">
        <SliderTrack class="slider__track"><SliderRange class="slider__range" /></SliderTrack>
        <SliderThumb class="slider__thumb" :aria-label="label" :aria-valuetext="text" />
    </SliderRoot>
</template>

<style scoped>
.slider { position: relative; display: flex; align-items: center; width: 100%; height: var(--target); touch-action: none; cursor: pointer; }
.slider__track { position: relative; flex: 1; height: 0.25rem; background: var(--color-line); }
.slider__range { position: absolute; height: 100%; background: var(--color-text); }
.slider__thumb { display: block; width: 0.5rem; height: 1.5rem; border-radius: 0.125rem; background: var(--color-text); }
</style>
