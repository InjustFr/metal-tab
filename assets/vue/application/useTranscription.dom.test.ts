import { describe, expect, it, vi } from 'vitest';
import { createApp } from 'vue';
import type { Tab, Transcriber } from '../domain/engine/contract.ts';
import { STANDARD_TUNING } from '../domain/tab.ts';
import { localLibrary } from '../infrastructure/localLibrary.ts';
import type { Recording } from '../infrastructure/recording.ts';
import { provideServices, type Site } from './services.ts';
import { useTranscription } from './useTranscription.ts';

const site: Site = { home: '#new', tabs: '#tabs', tab: (id) => `#tab-${id}`, signIn: null, account: null, setLanguage: () => {}, visit: () => {} };

function listening(trained: boolean) {
    const app = createApp({});
    provideServices(app, { library: localLibrary(), site, engine: { transcriber: { transcribe: vi.fn() }, coach: { judge: vi.fn(), listen: vi.fn() }, usesTrainedModel: () => Promise.resolve(trained) } });
    return app.runWithContext(() => useTranscription(() => {}));
}

const DROP_D = [64, 59, 55, 50, 45, 38];
const recording = { name: 'Riff', samples: new Float32Array(1), sampleRate: 44100 } as Recording;

function writing() {
    const opened: Tab[] = [];
    const listen = vi.fn((...[, , options]: Parameters<Transcriber['transcribe']>): Promise<Tab> => Promise.resolve({
        tuning: options?.tuning ?? STANDARD_TUNING,
        notes: [{ start: 0, end: 1, string: 1, fret: 0, palmMuted: false, bend: 0, confidence: 1 }],
    }));
    const app = createApp({});
    provideServices(app, { library: localLibrary(), site, engine: { transcriber: { transcribe: listen }, coach: { judge: vi.fn(), listen: vi.fn() }, usesTrainedModel: () => Promise.resolve(true) } });
    return { opened, ...app.runWithContext(() => useTranscription((tab) => opened.push(tab))) };
}

describe('the tuning found', () => {
    it('opens the tab at once when the player chose the tuning', async () => {
        const { opened, proposed, transcribe } = writing();
        await transcribe(recording, DROP_D);
        expect(proposed.value).toBeNull();
        expect(opened.map(({ tuning }) => tuning)).toEqual([DROP_D]);
    });

    it('waits for the player to confirm a tuning that was found', async () => {
        const { opened, proposed, transcribe, confirmTuning } = writing();
        await transcribe(recording, null);
        expect(opened).toEqual([]);
        expect(proposed.value?.tab.tuning).toEqual(STANDARD_TUNING);
        await confirmTuning([...STANDARD_TUNING]);
        expect(opened.map(({ tuning }) => tuning)).toEqual([STANDARD_TUNING]);
        expect(proposed.value).toBeNull();
    });

    it('writes the tab again when the player names another tuning', async () => {
        const { opened, proposed, transcribe, confirmTuning } = writing();
        await transcribe(recording, null);
        await confirmTuning(DROP_D);
        expect(opened.map(({ tuning }) => tuning)).toEqual([DROP_D]);
        expect(proposed.value).toBeNull();
    });
});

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
