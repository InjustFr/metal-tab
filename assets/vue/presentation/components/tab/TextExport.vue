<script setup lang="ts">
import { Copy } from '@lucide/vue';
import { ref, useTemplateRef } from 'vue';
import BaseButton from '../ui/BaseButton.vue';

const props = defineProps<{ text: string }>();
const box = useTemplateRef<HTMLTextAreaElement>('box');
const outcome = ref<'copied' | 'refused' | null>(null);

async function copy(): Promise<void> {
    try {
        await navigator.clipboard.writeText(props.text);
        outcome.value = 'copied';
    } catch {
        box.value?.select();
        outcome.value = 'refused';
    }
}
</script>

<template>
    <section class="export" :aria-label="$t('tab.text')">
        <div class="row">
            <BaseButton variant="primary" @click="copy"><Copy size="1.125rem" aria-hidden="true" />{{ $t('tab.copy') }}</BaseButton>
            <span role="status">{{ outcome ? $t(`tab.${outcome}`) : '' }}</span>
        </div>
        <textarea ref="box" class="export__text field" :value="text" :aria-label="$t('tab.text')" readonly rows="16" />
    </section>
</template>

<style scoped>
.export { display: grid; gap: var(--space-3); }
.export__text { width: 100%; font-family: ui-monospace, monospace; font-size: var(--font-size-sm); line-height: 1.35; white-space: pre; overflow: auto; resize: vertical; }
</style>
