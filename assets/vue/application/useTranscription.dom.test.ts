import { describe, expect, it, vi } from 'vitest';
import { createApp } from 'vue';
import { localLibrary } from '../infrastructure/localLibrary.ts';
import { provideServices, type Site } from './services.ts';
import { useTranscription } from './useTranscription.ts';

const site: Site = { home: '#new', tabs: '#tabs', tab: (id) => `#tab-${id}`, signIn: null, account: null, setLanguage: () => {}, visit: () => {} };

function listening(trained: boolean) {
    const app = createApp({});
    provideServices(app, { library: localLibrary(), site, engine: { transcriber: { transcribe: vi.fn() }, coach: { judge: vi.fn(), listen: vi.fn() }, usesTrainedModel: () => Promise.resolve(trained) } });
    return app.runWithContext(() => useTranscription(() => {}));
}

describe('transcription', () => {
    it('says when the trained model could not start', async () => {
        const { untrained } = listening(false);
        await vi.waitFor(() => { expect(untrained.value).toBe(true); });
    });

    it('says nothing when the trained model listens', async () => {
        const { untrained } = listening(true);
        await Promise.resolve();
        await Promise.resolve();
        expect(untrained.value).toBe(false);
    });
});
