import { describe, expect, it } from 'vitest';
import { ENGINE_SAMPLE_RATE } from '../../domain/engine/contract.ts';
import { noteAt, playedBy, tabOf } from '../../domain/engine/guitarHarness.ts';
import { createHarmonicModel } from '../../domain/engine/harmonicModel.ts';
import { createEngine, type Engine } from './index.ts';
import { createLocalEngine } from './localEngine.ts';
import type { Reply, Request } from './protocol.ts';
import { createServer } from './serve.ts';
import type { WorkerLike } from './workerEngine.ts';

const riff = tabOf([noteAt(0.3, 6, 0), noteAt(0.7, 6, 3), noteAt(1.1, 5, 2)]);
const recording = playedBy(riff, 1.6);

class SameThreadWorker extends EventTarget implements WorkerLike {
    terminated = false;
    readonly #serve = createServer(Promise.resolve(createLocalEngine(createHarmonicModel())), (reply) => this.#post(reply));

    constructor() {
        super();
        setTimeout(() => this.#post({ kind: 'ready' }), 0);
    }

    postMessage(request: Request): void {
        void this.#serve(structuredClone(request));
    }

    terminate(): void {
        this.terminated = true;
    }

    #post(reply: Reply): void {
        this.dispatchEvent(new MessageEvent('message', { data: structuredClone(reply) }));
    }
}

class RefusedWorker extends EventTarget implements WorkerLike {
    constructor() {
        super();
        setTimeout(() => this.dispatchEvent(new Event('error')), 0);
    }

    postMessage(): void {
        throw new Error('Never started');
    }

    terminate(): void {
        this.dispatchEvent(new Event('terminated'));
    }
}

async function usesEveryPart({ transcriber, coach, usesTrainedModel }: Engine): Promise<void> {
    expect(await usesTrainedModel()).toBe(false);
    const shares: number[] = [];
    const tab = await transcriber.transcribe(recording, ENGINE_SAMPLE_RATE, {}, (share) => shares.push(share));
    expect(tab.notes).toHaveLength(3);
    expect(shares.at(-1)).toBe(1);
    const take = await coach.judge(riff, recording, ENGINE_SAMPLE_RATE);
    expect(take.marks.map(({ mark }) => mark)).toEqual(['right', 'right', 'right']);
    const live = coach.listen(riff, ENGINE_SAMPLE_RATE, { latency: 0 });
    expect((await live.push(recording)).map(({ mark }) => mark)).toEqual(['right', 'right', 'right']);
    expect(await live.finish()).toEqual(await coach.judge(riff, recording, ENGINE_SAMPLE_RATE, { latency: 0 }));
}

describe('createEngine', () => {
    it('works through a worker', async () => {
        await usesEveryPart(createEngine(() => new SameThreadWorker()));
    });

    it('works on the page when a worker cannot be created', async () => {
        await usesEveryPart(createEngine(() => { throw new Error('Refused'); }));
    });

    it('works on the page when the worker is refused before it answers', async () => {
        await usesEveryPart(createEngine(() => new RefusedWorker()));
    });

    it('lets the page paint between two chunks', async () => {
        let painted = 0;
        const timer = setInterval(() => { painted += 1; }, 1);
        const { transcriber } = createEngine(() => { throw new Error('Refused'); });
        await transcriber.transcribe(playedBy(riff, 12), ENGINE_SAMPLE_RATE);
        clearInterval(timer);
        expect(painted).toBeGreaterThan(1);
    }, 20_000);

    it('reports the trained model only when both of its parts started', async () => {
        const trained = { ...createHarmonicModel(), isTrained: true };
        const hearStrings = (): Promise<Float32Array> => Promise.resolve(new Float32Array(0));
        expect(await createLocalEngine(trained).usesTrainedModel()).toBe(false);
        expect(await createLocalEngine({ ...trained, hearStrings }).usesTrainedModel()).toBe(true);
    });

    it('passes a failure of the engine on', async () => {
        const live = createEngine(() => new SameThreadWorker()).coach.listen(riff, ENGINE_SAMPLE_RATE);
        const other = createEngine(() => new SameThreadWorker());
        const first = other.coach.listen(riff, ENGINE_SAMPLE_RATE);
        await first.push(recording);
        await other.coach.listen(riff, ENGINE_SAMPLE_RATE).push(recording);
        await expect(first.finish()).rejects.toThrow('not being listened to');
        await expect(live.push(recording)).resolves.toBeDefined();
    });
});
