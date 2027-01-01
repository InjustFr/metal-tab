<script setup lang="ts">
import AppHeader from '../components/ui/AppHeader.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import { useServices } from '../../application/services.ts';

defineProps<{ error: string }>();
const { site } = useServices();
</script>

<template>
    <AppHeader />
    <main class="page">
        <h1>{{ $t('auth.login.title') }}</h1>
        <p class="refused" role="alert">{{ error }}</p>
        <p>{{ $t('auth.login.intro') }}</p>
        <BaseButton variant="primary" @click="site.visit('/login')">{{ $t('auth.login.retry') }}</BaseButton>
    </main>
</template>
