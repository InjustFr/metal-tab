<script setup lang="ts">
import { LibraryBig, LogIn, LogOut, Plus } from '@lucide/vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useServices } from '../../../application/services.ts';
import { speak } from '../../../i18n/index.ts';
import { LANGUAGES, languageFrom } from '../../../i18n/locale.ts';
import BaseButton from './BaseButton.vue';
import BaseSelect from './BaseSelect.vue';

const { site } = useServices();
const { locale } = useI18n();
const language = computed({
    get: () => locale.value,
    set: (tag: string) => {
        speak(languageFrom(tag));
        site.setLanguage(languageFrom(tag));
    },
});
</script>

<template>
    <header class="header">
        <a class="header__brand" :href="site.home">Metal Tab</a>
        <nav class="header__links" :aria-label="$t('common.menu')">
            <a class="header__link" :href="site.home"><Plus size="1.25rem" aria-hidden="true" /><span>{{ $t('common.newTab') }}</span></a>
            <a class="header__link" :href="site.tabs"><LibraryBig size="1.25rem" aria-hidden="true" /><span>{{ $t('common.myTabs') }}</span></a>
            <a v-if="site.signIn && !site.account" class="header__link" :href="site.signIn"><LogIn size="1.25rem" aria-hidden="true" /><span>{{ $t('common.signIn') }}</span></a>
            <BaseButton v-if="site.account" variant="quiet" :label="$t('common.signOut', { email: site.account.email })" @click="site.account.signOut()"><LogOut size="1.25rem" aria-hidden="true" /></BaseButton>
        </nav>
        <BaseSelect v-model="language" class="header__language" :label="$t('common.language')" :options="LANGUAGES" />
    </header>
</template>

<style scoped>
.header { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2) var(--space-4); max-width: var(--page); margin: 0 auto; padding: var(--space-3) var(--gutter); }
.header__brand { font-size: var(--font-size-lg); font-stretch: 125%; font-weight: 800; letter-spacing: -0.02em; text-decoration: none; }
.header__links { display: flex; align-items: center; gap: var(--space-1); margin-left: auto; }
.header__link { display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); min-width: var(--target); min-height: var(--target); padding: 0 var(--space-3); border-radius: var(--radius); text-decoration: none; font-weight: 600; }
.header__link:hover { background: var(--color-hover); }
@media (max-width: 40rem) {
    .header__links { order: 3; width: 100%; margin: 0 calc(-1 * var(--space-3)); }
    .header__language { margin-left: auto; }
}
</style>
