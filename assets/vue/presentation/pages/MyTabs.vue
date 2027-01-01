<script setup lang="ts">
import { Trash2 } from '@lucide/vue';
import { onMounted, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServices } from '../../application/services.ts';
import { tuningLetters } from '../../domain/noteNames.ts';
import type { TabCard } from '../../domain/library.ts';
import AppHeader from '../components/ui/AppHeader.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import ConfirmDialog from '../components/ui/ConfirmDialog.vue';

const { library, site } = useServices();
const { d } = useI18n();

const tabs = shallowRef<readonly TabCard[] | null>(null);
const failure = ref<'list' | 'remove' | null>(null);
const leaving = shallowRef<TabCard | null>(null);
const asking = ref(false);

async function load(): Promise<void> {
    failure.value = null;
    try {
        const mine = await library.list();
        tabs.value = mine;
    } catch {
        failure.value = 'list';
    }
}

function ask(tab: TabCard): void {
    leaving.value = tab;
    asking.value = true;
}

async function remove(): Promise<void> {
    const tab = leaving.value;
    asking.value = false;
    if (!tab) return;
    try {
        await library.remove(tab.id);
        await load();
    } catch {
        failure.value = 'remove';
    }
}

onMounted(() => void load());
</script>

<template>
    <AppHeader />
    <main class="page">
        <h1>{{ $t('common.myTabs') }}</h1>
        <div v-if="failure" class="row" role="alert">
            <p class="refused">{{ $t(`library.failure.${failure}`) }}</p>
            <BaseButton v-if="failure === 'list'" @click="load">{{ $t('common.retry') }}</BaseButton>
        </div>
        <p v-else-if="!tabs" role="status">{{ $t('library.loading') }}</p>
        <p v-else-if="tabs.length === 0">{{ $t('library.empty') }} <a :href="site.home">{{ $t('library.first') }}</a></p>
        <ul v-if="tabs && tabs.length > 0" class="tabs">
            <li v-for="tab in tabs" :key="tab.id" class="tabs__item">
                <a class="tabs__name" :href="site.tab(tab.id)">{{ tab.name }}</a>
                <span class="tabs__facts muted tabular">{{ tuningLetters(tab.tuning) }} · {{ $t('library.notes', tab.noteCount) }} · {{ d(new Date(tab.updatedAt), { dateStyle: 'medium' }) }}</span>
                <BaseButton variant="quiet" :label="$t('library.remove', { name: tab.name })" @click="ask(tab)"><Trash2 size="1.25rem" aria-hidden="true" /></BaseButton>
            </li>
        </ul>
        <ConfirmDialog v-model="asking" :title="$t('library.removeTitle', { name: leaving?.name ?? '' })" :text="$t('library.removeText')" :action="$t('library.removeAction')" @confirm="remove" />
    </main>
</template>

<style scoped>
.tabs { margin: 0; padding: 0; list-style: none; }
.tabs__item { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 0 var(--space-4); padding: var(--space-3) 0; border-top: 0.0625rem solid var(--color-line); }
.tabs__name { min-height: var(--target); align-content: center; overflow-wrap: anywhere; font-size: var(--font-size-lg); font-weight: 700; text-decoration: none; }
.tabs__name:hover { text-decoration: underline; }
.tabs__facts { grid-row: 2; }
.tabs__item > :last-child { grid-row: 1 / 3; grid-column: 2; }
</style>
