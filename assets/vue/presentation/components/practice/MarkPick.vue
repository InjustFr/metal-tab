<script setup lang="ts">
import type { Verdict } from '../../../domain/takeSummary.ts';

defineProps<{ verdict: Verdict | 'extra' }>();
</script>

<template>
    <span :class="['pick', `pick--${verdict}`]" aria-hidden="true" />
</template>

<style scoped>
.pick { display: inline-block; flex: none; width: 1rem; height: 1rem; border: 0.125rem solid transparent; border-radius: 45% 45% 50% 50% / 30% 30% 70% 70%; }
.pick--right { background: var(--mark-right); }
.pick--early { background: var(--mark-early); }
.pick--late { background: var(--mark-late); }
.pick--wrong { background: var(--mark-wrong); }
.pick--unsure { background: var(--mark-unsure); }
.pick--missed { border: 0.125rem dashed var(--mark-missed); }
.pick--extra { width: 0.75rem; height: 0.75rem; border-radius: 0; background: var(--mark-extra); transform: rotate(45deg); }
</style>
