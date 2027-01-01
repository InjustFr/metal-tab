<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { PastTake } from '../../../domain/library.ts';
import TakeCounts from './TakeCounts.vue';

defineProps<{ takes: readonly PastTake[] }>();
const { d } = useI18n();
</script>

<template>
    <section class="takes">
        <h2>{{ $t('practice.past') }}</h2>
        <ol class="takes__list">
            <li v-for="take in takes" :key="take.id" class="takes__item">
                <span class="tabular"><time :datetime="take.playedAt">{{ d(new Date(take.playedAt), { dateStyle: 'medium', timeStyle: 'short' }) }}</time> · {{ Math.round(take.speed * 100) }} %</span>
                <TakeCounts :summary="take.summary" />
            </li>
        </ol>
    </section>
</template>

<style scoped>
.takes { display: grid; gap: var(--space-3); }
.takes__list { margin: 0; padding: 0; list-style: none; }
.takes__item { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-6); padding: var(--space-3) 0; border-top: 0.0625rem solid var(--color-line); }
</style>
