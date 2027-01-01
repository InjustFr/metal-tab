<script setup lang="ts">
import { computed } from 'vue';
import { VERDICTS, type TakeSummary } from '../../../domain/takeSummary.ts';
import MarkPick from './MarkPick.vue';

const props = defineProps<{ summary: TakeSummary }>();
const counted = computed(() => [...VERDICTS, 'extra' as const].filter((verdict) => props.summary[verdict] > 0));
</script>

<template>
    <ul class="counts">
        <li v-for="verdict in counted" :key="verdict" class="counts__item tabular"><MarkPick :verdict="verdict" />{{ $t(`practice.count.${verdict}`, summary[verdict]) }}</li>
    </ul>
</template>

<style scoped>
.counts { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-6); margin: 0; padding: 0; list-style: none; }
.counts__item { display: inline-flex; align-items: center; gap: var(--space-2); }
</style>
