import type { LiveTake } from '../../domain/engine/contract.ts';
import type { Engine } from './localEngine.ts';
import type { Answer, Reply, Request } from './protocol.ts';

export function createServer(engine: Promise<Engine>, reply: (reply: Reply) => void): (request: Request) => Promise<void> {
    const takes = new Map<number, LiveTake>();

    function takeOf(id: number): LiveTake {
        const take = takes.get(id);
        if (!take) {
            throw new Error('This take is not being listened to');
        }
        return take;
    }

    async function answer(request: Request): Promise<Answer> {
        const { transcriber, coach, usesTrainedModel } = await engine;
        switch (request.kind) {
            case 'usesTrainedModel':
                return usesTrainedModel();
            case 'transcribe':
                return transcriber.transcribe(request.samples, request.sampleRate, request.options, (share) =>
                    reply({ kind: 'progress', id: request.id, share }));
            case 'judge':
                return coach.judge(request.tab, request.samples, request.sampleRate, request.options);
            case 'listen':
                takes.clear();
                takes.set(request.take, coach.listen(request.tab, request.sampleRate, request.options));
                return null;
            case 'push':
                return takeOf(request.take).push(request.samples);
            case 'finish':
                return takeOf(request.take).finish();
        }
    }

    return async (request) => {
        try {
            reply({ kind: 'answer', id: request.id, answer: await answer(request) });
        } catch (error) {
            reply({ kind: 'failure', id: request.id, message: error instanceof Error ? error.message : String(error) });
        }
    };
}
