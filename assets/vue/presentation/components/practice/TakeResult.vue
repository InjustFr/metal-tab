<script setup lang="ts">
import { computed } from 'vue';
import type { NoteMark, Tab, Take } from '../../../domain/engine/contract.ts';
import { clock } from '../../../domain/clock.ts';
import { pitchName } from '../../../domain/noteNames.ts';
import { summarize, verdictOf } from '../../../domain/takeSummary.ts';
import MarkPick from './MarkPick.vue';
import TakeCounts from './TakeCounts.vue';

const props = defineProps<{ take: Take; tab: Tab }>();
defineEmits<{ seek: [time: number] }>();

const summary = computed(() => summarize(props.take));
const onOtherString = (mark: NoteMark): boolean => mark.mark !== 'wrong' && mark.heardString !== null && mark.heardString !== props.tab.notes[mark.noteIndex]?.string;
const remarks = computed(() => props.take.marks
    .filter((mark) => verdictOf(mark) !== 'right' || onOtherString(mark))
    .flatMap((mark) => {
        const note = props.tab.notes[mark.noteIndex];
        return note ? [{ mark, note, verdict: verdictOf(mark), moved: onOtherString(mark) }] : [];
    }));
const offset = ({ deviationMs }: NoteMark): string => (deviationMs === null ? '' : `${deviationMs > 0 ? '+' : ''}${Math.round(deviationMs)} ms`);
</script>

<template>
    <div class="result">
        <h2>{{ summary.share === null ? $t('practice.nothingJudged') : $t('practice.share', { share: Math.round(summary.share * 100) }) }}</h2>
        <TakeCounts :summary="summary" />
        <p class="muted">{{ $t('practice.latency', { delay: Math.round(take.latency * 1000) }) }}</p>
        <ul v-if="remarks.length > 0" class="result__remarks" tabindex="0" :aria-label="$t('practice.remarks')">
            <li v-for="{ mark, note, verdict, moved } in remarks" :key="mark.noteIndex">
                <button type="button" class="result__remark tabular" @click="$emit('seek', note.start)">
                    <span>{{ clock(note.start) }}</span>
                    <span>{{ $t('practice.place', { string: note.string, fret: note.fret }) }}</span>
                    <span class="result__verdict"><MarkPick :verdict="verdict" />{{ $t(`practice.verdict.${verdict}`) }}</span>
                    <span v-if="verdict === 'early' || verdict === 'late'">{{ offset(mark) }}</span>
                    <span v-else-if="verdict === 'wrong' && mark.heardPitch !== null">{{ $t('practice.heard', { pitch: pitchName(mark.heardPitch) }) }}</span>
                    <span v-if="moved" class="muted">{{ $t('practice.otherString', { string: mark.heardString }) }}</span>
                </button>
            </li>
        </ul>
    </div>
</template>

<style scoped>
.result { display: grid; gap: var(--space-3); min-width: 0; }
.result__remarks { max-height: 22rem; margin: 0; padding: 0; overflow: auto; border-block: 0.0625rem solid var(--color-line); list-style: none; }
.result__remark { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--space-4); width: 100%; min-height: var(--target); padding: var(--space-2); border: none; background: none; text-align: left; cursor: pointer; }
.result__remark:hover { background: var(--color-hover); }
.result__verdict { display: inline-flex; align-items: center; gap: var(--space-2); font-weight: 600; }
</style>
