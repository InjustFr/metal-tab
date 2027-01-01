<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue';
import { useServices } from '../../application/services.ts';
import { useSavedTab } from '../../application/useSavedTab.ts';
import type { Tab } from '../../domain/engine/contract.ts';
import type { SavedTab } from '../../domain/library.ts';
import type { Recording } from '../../application/attachRecording.ts';
import TabDesk from '../components/tab/TabDesk.vue';
import TranscribePanel from '../components/transcribe/TranscribePanel.vue';
import AppHeader from '../components/ui/AppHeader.vue';
import BaseButton from '../components/ui/BaseButton.vue';

const props = defineProps<{ tabId?: string | null }>();
const { library } = useServices();

const opened = shallowRef<SavedTab | null>(null);
const made = shallowRef<{ tab: Tab; recording: Recording } | null>(null);
const failed = ref(false);
const resumed = useSavedTab(shallowRef<Tab>({ tuning: [], notes: [] }), ref<string>(''), ref<string | null>(null));

async function open(id: string): Promise<void> {
    failed.value = false;
    try {
        const found = await library.open(id);
        opened.value = found;
    } catch {
        failed.value = true;
    }
}

onMounted(() => void (props.tabId ? open(props.tabId) : resumed.resume()));
</script>

<template>
    <AppHeader />
    <main class="page">
        <TabDesk v-if="made" :saved-id="null" :initial-name="made.recording.name" :initial-tab="made.tab" :recording="made.recording" />
        <TabDesk v-else-if="opened" :saved-id="opened.id" :initial-name="opened.name" :initial-tab="opened.tab" :recording="null" />
        <div v-else-if="failed && tabId" class="row" role="alert">
            <p class="refused">{{ $t('tab.cannotOpen') }}</p>
            <BaseButton @click="open(tabId)">{{ $t('common.retry') }}</BaseButton>
        </div>
        <p v-else-if="tabId" role="status">{{ $t('tab.opening') }}</p>
        <TranscribePanel v-else @tab="(tab, recording) => { made = { tab, recording }; }" />
    </main>
</template>
