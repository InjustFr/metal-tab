<script setup lang="ts">
import { Check, ChevronDown } from '@lucide/vue';
import { SelectContent, SelectItem, SelectItemIndicator, SelectItemText, SelectPortal, SelectRoot, SelectTrigger, SelectValue, SelectViewport } from 'reka-ui';

defineProps<{ label: string; options: readonly { readonly value: string; readonly label: string }[]; disabled?: boolean }>();
const model = defineModel<string>({ required: true });
</script>

<template>
    <SelectRoot v-model="model" :disabled="disabled ?? false">
        <SelectTrigger class="select field" :aria-label="label">
            <SelectValue class="select__value" />
            <ChevronDown size="1rem" aria-hidden="true" />
        </SelectTrigger>
        <SelectPortal>
            <SelectContent class="popover" position="popper" :side-offset="4">
                <SelectViewport>
                    <SelectItem v-for="option in options" :key="option.value" :value="option.value" class="popover__item">
                        <span class="select__tick"><SelectItemIndicator><Check size="1rem" aria-hidden="true" /></SelectItemIndicator></span>
                        <SelectItemText>{{ option.label }}</SelectItemText>
                    </SelectItem>
                </SelectViewport>
            </SelectContent>
        </SelectPortal>
    </SelectRoot>
</template>

<style scoped>
.select { display: inline-flex; align-items: center; justify-content: space-between; gap: var(--space-2); max-width: 100%; cursor: pointer; }
.select:hover { background: var(--color-hover); }
.select:disabled { opacity: 0.45; cursor: not-allowed; }
.select__value { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.select__tick { display: inline-flex; width: 1rem; }
</style>
