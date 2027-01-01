import type { NoteMark, Progress, Tab, Take } from '../../domain/engine/contract.ts';
import type { Engine } from './localEngine.ts';
import type { Answer, Reply, Request, Task } from './protocol.ts';

interface Waiting {
    readonly resolve: (answer: Answer) => void;
    readonly reject: (error: Error) => void;
    readonly onProgress: Progress | undefined;
}

export type WorkerLike = Pick<Worker, 'addEventListener' | 'postMessage' | 'terminate'>;

const LONGEST_START = 10_000;

function started(worker: WorkerLike): Promise<void> {
    return new Promise((resolve, reject) => {
        const refuse = (): void => reject(new Error('The worker did not start'));
        const limit = setTimeout(refuse, LONGEST_START);
        worker.addEventListener('message', () => {
            clearTimeout(limit);
            resolve();
        }, { once: true });
        worker.addEventListener('error', () => {
            clearTimeout(limit);
            refuse();
        }, { once: true });
    });
}

function createClient(worker: WorkerLike): (task: Task, onProgress?: Progress) => Promise<Answer> {
    const waiting = new Map<number, Waiting>();
    let last = 0;
    worker.addEventListener('message', ({ data }: MessageEvent<Reply>) => {
        const asker = data.kind === 'ready' ? undefined : waiting.get(data.id);
        if (data.kind === 'ready' || !asker) {
            return;
        }
        if (data.kind === 'progress') {
            asker.onProgress?.(data.share);
            return;
        }
        waiting.delete(data.id);
        if (data.kind === 'answer') {
            asker.resolve(data.answer);
        } else {
            asker.reject(new Error(data.message));
        }
    });
    worker.addEventListener('error', () => {
        waiting.forEach(({ reject }) => reject(new Error('The engine stopped')));
        waiting.clear();
    });
    return (task, onProgress) => new Promise((resolve, reject) => {
        last += 1;
        waiting.set(last, { resolve, reject, onProgress });
        const request: Request = { ...task, id: last };
        worker.postMessage(request);
    });
}

export async function createWorkerEngine(create: () => WorkerLike): Promise<Engine> {
    const worker = create();
    const ask = createClient(worker);
    try {
        await started(worker);
    } catch (error) {
        worker.terminate();
        throw error;
    }
    let lastTake = 0;
    return {
        usesTrainedModel: async () => await ask({ kind: 'usesTrainedModel' }) as boolean,
        transcriber: {
            transcribe: async (samples, sampleRate, options = {}, onProgress) =>
                await ask({ kind: 'transcribe', samples, sampleRate, options }, onProgress) as Tab,
        },
        coach: {
            judge: async (tab, samples, sampleRate, options = {}) =>
                await ask({ kind: 'judge', tab, samples, sampleRate, options }) as Take,
            listen(tab, sampleRate, options = {}) {
                lastTake += 1;
                const take = lastTake;
                const listening = ask({ kind: 'listen', take, tab, sampleRate, options });
                return {
                    async push(samples) {
                        await listening;
                        return await ask({ kind: 'push', take, samples }) as readonly NoteMark[];
                    },
                    async finish() {
                        await listening;
                        return await ask({ kind: 'finish', take }) as Take;
                    },
                };
            },
        },
    };
}
