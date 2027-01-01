import type { Language } from '../i18n/locale.ts';
import { send } from '../infrastructure/http.ts';
import type { Site } from './services.ts';

export interface Session {
    readonly email: string;
    readonly logoutToken: string;
}

const A_YEAR = 31536000;

export function readSession(): Session | null {
    const text = document.getElementById('app-session')?.textContent;
    return text ? JSON.parse(text) as Session : null;
}

function signOut(token: string): void {
    const form = document.createElement('form');
    form.method = 'post';
    form.action = '/logout';
    const field = document.createElement('input');
    field.type = 'hidden';
    field.name = '_csrf_token';
    field.value = token;
    form.append(field);
    document.body.append(form);
    form.submit();
}

function rememberLanguage(language: Language, session: Session | null): void {
    document.cookie = `locale=${language}; path=/; max-age=${A_YEAR}; samesite=lax`;
    if (session) send('PUT', '/api/me/language', { language }).catch(() => undefined);
}

export const webSite = (session: Session | null): Site => ({
    home: '/',
    tabs: '/tabs',
    tab: (id) => `/tabs/${id}`,
    signIn: '/login',
    account: session && { email: session.email, signOut: () => { signOut(session.logoutToken); } },
    setLanguage: (language) => { rememberLanguage(language, session); },
    visit: (address) => { location.assign(address); },
});
