import type { LiveTake } from '../../domain/engine/contract.ts';
import { loadModel } from './loadModel.ts';
import { createLocalEngine, type Engine } from './localEngine.ts';
import { createWorkerEngine, type WorkerLike } from './workerEngine.ts';

export type { Engine } from './localEngine.ts';

const startWorker = (): WorkerLike => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

export function createEngine(create: () => WorkerLike = startWorker): Engine {
    const engine = createWorkerEngine(create).catch(async () => createLocalEngine(await loadModel()));
    return {
        usesTrainedModel: async () => (await engine).usesTrainedModel(),
        transcriber: {
            transcribe: async (...recording) => (await engine).transcriber.transcribe(...recording),
        },
        coach: {
            judge: async (...take) => (await engine).coach.judge(...take),
            listen(...take) {
                const live: Promise<LiveTake> = engine.then(({ coach }) => coach.listen(...take));
                return {
                    push: async (samples) => (await live).push(samples),
                    finish: async () => (await live).finish(),
                };
            },
        },
    };
}
