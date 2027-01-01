<script setup lang="ts">
import { AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogOverlay, AlertDialogPortal, AlertDialogRoot, AlertDialogTitle } from 'reka-ui';
import BaseButton from './BaseButton.vue';

defineProps<{ title: string; text: string; action: string }>();
defineEmits<{ confirm: [] }>();
const open = defineModel<boolean>({ required: true });
</script>

<template>
    <AlertDialogRoot v-model:open="open">
        <AlertDialogPortal>
            <AlertDialogOverlay class="dialog__veil" />
            <AlertDialogContent class="dialog">
                <AlertDialogTitle as="h2">{{ title }}</AlertDialogTitle>
                <AlertDialogDescription>{{ text }}</AlertDialogDescription>
                <div class="row">
                    <BaseButton variant="primary" @click="$emit('confirm')">{{ action }}</BaseButton>
                    <AlertDialogCancel as-child><BaseButton>{{ $t('common.cancel') }}</BaseButton></AlertDialogCancel>
                </div>
            </AlertDialogContent>
        </AlertDialogPortal>
    </AlertDialogRoot>
</template>
