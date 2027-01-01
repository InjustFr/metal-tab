import { inject, type App, type InjectionKey } from 'vue';
import type { Coach, Transcriber } from '../domain/engine/contract.ts';
import type { TabLibrary } from '../domain/library.ts';
import type { Language } from '../i18n/locale.ts';

export interface Engine {
    readonly transcriber: Transcriber;
    readonly coach: Coach;
    readonly usesTrainedModel: () => Promise<boolean>;
}

export interface Site {
    readonly home: string;
    readonly tabs: string;
    tab(id: string): string;
    readonly signIn: string | null;
    readonly account: { readonly email: string; signOut(): void } | null;
    setLanguage(language: Language): void;
    visit(address: string): void;
}

export interface Services {
    readonly engine: Engine;
    readonly library: TabLibrary;
    readonly site: Site;
}

const SERVICES: InjectionKey<Services> = Symbol('services');

export const provideServices = (app: App, services: Services): void => { app.provide(SERVICES, services); };

export function useServices(): Services {
    const services = inject(SERVICES);
    if (!services) throw new Error('services');
    return services;
}
