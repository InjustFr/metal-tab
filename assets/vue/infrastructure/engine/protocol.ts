import type { JudgeOptions, NoteMark, Tab, Take, TranscribeOptions } from '../../domain/engine/contract.ts';

export type Task =
    | { readonly kind: 'usesTrainedModel' }
    | { readonly kind: 'transcribe'; readonly samples: Float32Array; readonly sampleRate: number; readonly options: TranscribeOptions }
    | { readonly kind: 'judge'; readonly tab: Tab; readonly samples: Float32Array; readonly sampleRate: number; readonly options: JudgeOptions }
    | { readonly kind: 'listen'; readonly take: number; readonly tab: Tab; readonly sampleRate: number; readonly options: JudgeOptions }
    | { readonly kind: 'push'; readonly take: number; readonly samples: Float32Array }
    | { readonly kind: 'finish'; readonly take: number };

export type Request = Task & { readonly id: number };

export type Answer = Tab | Take | readonly NoteMark[] | boolean | null;

export type Reply =
    | { readonly kind: 'ready' }
    | { readonly kind: 'progress'; readonly id: number; readonly share: number }
    | { readonly kind: 'answer'; readonly id: number; readonly answer: Answer }
    | { readonly kind: 'failure'; readonly id: number; readonly message: string };
