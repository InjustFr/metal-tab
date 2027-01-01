<script setup lang="ts">
import { computed } from 'vue';
import { useMicrophone } from '../../../application/useMicrophone.ts';
import BaseSelect from './BaseSelect.vue';

const { inputs, inputId } = useMicrophone();
const chosen = computed({ get: () => inputId.value ?? inputs.value[0]?.id ?? '', set: (id) => { inputId.value = id; } });
</script>

<template>
    <BaseSelect v-if="inputs.length > 1" v-model="chosen" :label="$t('common.input')" :options="inputs.map(({ id, label }) => ({ value: id, label }))" />
</template>
