<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import MyTabs from './MyTabs.vue';
import Studio from './Studio.vue';

const PREFIX = '#tab-';
const route = ref(location.hash);
const visit = ref(0);

function follow(): void {
    route.value = location.hash;
    visit.value++;
}

function again({ target }: MouseEvent): void {
    if (target instanceof Element && target.closest('a')?.hash === location.hash && location.hash !== '') follow();
}

onMounted(() => {
    window.addEventListener('hashchange', follow);
    document.addEventListener('click', again);
});
onBeforeUnmount(() => {
    window.removeEventListener('hashchange', follow);
    document.removeEventListener('click', again);
});
</script>

<template>
    <MyTabs v-if="route === '#tabs'" :key="visit" />
    <Studio v-else :key="`studio-${visit}`" :tab-id="route.startsWith(PREFIX) ? route.slice(PREFIX.length) : null" />
    <footer class="notice">
        <p>{{ $t('common.firstVersion') }}</p>
        <p>{{ $t('common.keptHere') }}</p>
    </footer>
</template>

<style scoped>
.notice { display: grid; gap: var(--space-2); max-width: var(--page); margin: 0 auto; padding: var(--space-6) var(--gutter); border-top: 0.0625rem solid var(--color-line); color: var(--color-muted); }
</style>
