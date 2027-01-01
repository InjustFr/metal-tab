export type Language = 'fr' | 'en';

export const LANGUAGES: { value: Language; label: string }[] = [
    { value: 'fr', label: 'Français' },
    { value: 'en', label: 'English' },
];

const DEFAULT_LANGUAGE: Language = 'en';

export const languageFrom = (tag: string | null | undefined): Language =>
    LANGUAGES.find(({ value }) => tag?.startsWith(value))?.value ?? DEFAULT_LANGUAGE;
