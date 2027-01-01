<script setup lang="ts">
const props = defineProps<{ level: number }>();
const CLIPPING = 0.99;
</script>

<template>
    <span class="level">
        <span class="level__bar" role="meter" :aria-label="$t('common.inputLevel')" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(Math.min(1, props.level) * 100)">
            <span class="level__fill" :style="{ transform: `scaleX(${Math.min(1, props.level)})` }" />
        </span>
        <span class="level__text">{{ props.level >= CLIPPING ? $t('common.tooLoud') : '' }}</span>
    </span>
</template>

<style scoped>
.level { display: inline-flex; align-items: center; gap: var(--space-2); }
.level__bar { width: 8rem; height: 0.5rem; background: var(--color-line); }
.level__fill { display: block; height: 100%; background: var(--color-text); transform-origin: left; }
.level__text { color: var(--color-refused); font-size: var(--font-size-sm); }
</style>
