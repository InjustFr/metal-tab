import { createI18n } from 'vue-i18n';
import enAuth from './en/auth.json';
import enCommon from './en/common.json';
import enLibrary from './en/library.json';
import enPractice from './en/practice.json';
import enTab from './en/tab.json';
import enTranscribe from './en/transcribe.json';
import frAuth from './fr/auth.json';
import frCommon from './fr/common.json';
import frLibrary from './fr/library.json';
import frPractice from './fr/practice.json';
import frTab from './fr/tab.json';
import frTranscribe from './fr/transcribe.json';
import { languageFrom, type Language } from './locale.ts';

const messages = {
    en: { auth: enAuth, common: enCommon, library: enLibrary, practice: enPractice, tab: enTab, transcribe: enTranscribe },
    fr: { auth: frAuth, common: frCommon, library: frLibrary, practice: frPractice, tab: frTab, transcribe: frTranscribe },
};

export const i18n = createI18n({
    legacy: false,
    locale: languageFrom(document.documentElement.lang),
    fallbackLocale: 'en',
    messages,
    pluralRules: { fr: (choice: number) => (choice < 2 ? 0 : 1) },
});

export function speak(language: Language): void {
    i18n.global.locale.value = language;
    document.documentElement.lang = language;
}
