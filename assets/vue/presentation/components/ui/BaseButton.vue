<script setup lang="ts">
withDefaults(defineProps<{
    variant?: 'primary' | 'secondary' | 'quiet';
    type?: 'button' | 'submit';
    disabled?: boolean;
    pressed?: boolean | undefined;
    label?: string | undefined;
}>(), { variant: 'secondary', type: 'button', disabled: false, pressed: undefined, label: undefined });
</script>

<template>
    <button :type="type" :class="['button', `button--${variant}`, { 'button--icon': label }]" :disabled="disabled" :aria-pressed="pressed" :aria-label="label" :title="label">
        <slot />
    </button>
</template>

<style scoped>
.button { display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); min-height: var(--target); padding: 0 var(--space-4); border: 0.0625rem solid transparent; border-radius: var(--radius); font-weight: 600; cursor: pointer; transition: background-color 150ms var(--ease), border-color 150ms var(--ease); }
.button--icon { min-width: var(--target); padding: 0 var(--space-2); }
.button--primary { background: var(--color-text); color: var(--color-on-text); }
.button--primary:hover { background: var(--color-muted); }
.button--secondary { border-color: var(--color-edge); background: var(--color-raised); }
.button--quiet { background: none; }
.button--secondary:hover, .button--quiet:hover { background: var(--color-hover); }
.button[aria-pressed="true"] { border-color: var(--color-text); background: var(--color-text); color: var(--color-on-text); }
.button:disabled { opacity: 0.45; cursor: not-allowed; }
@media (prefers-reduced-motion: reduce) { .button { transition: none; } }
</style>
