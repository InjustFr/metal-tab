import { onScopeDispose, ref, shallowRef } from 'vue';
import { audioInputs, openMicrophone, type AudioInput, type Microphone } from '../infrastructure/microphone.ts';

export type MicrophoneProblem = 'refused' | 'absent' | 'failed';

export type OpenMicrophone = typeof openMicrophone;

const PROBLEMS: Record<string, MicrophoneProblem> = {
    NotAllowedError: 'refused',
    SecurityError: 'refused',
    NotFoundError: 'absent',
    OverconstrainedError: 'absent',
};

const problemOf = (error: unknown): MicrophoneProblem => (error instanceof Error ? PROBLEMS[error.name] ?? 'failed' : 'failed');

const peak = (samples: Float32Array): number => samples.reduce((highest, sample) => Math.max(highest, Math.abs(sample)), 0);

const inputId = ref<string | null>(null);
const inputs = shallowRef<readonly AudioInput[]>([]);

export function useMicrophone(open: OpenMicrophone = openMicrophone) {
    const problem = ref<MicrophoneProblem | null>(null);
    const level = ref(0);
    let microphone: Microphone | null = null;
    let disposed = false;

    function close(): void {
        microphone?.close();
        microphone = null;
        level.value = 0;
    }

    async function listen(onSamples: (samples: Float32Array) => void): Promise<number | null> {
        close();
        problem.value = null;
        try {
            const opened = await open(inputId.value, (samples) => {
                level.value = peak(samples);
                onSamples(samples);
            });
            if (disposed) {
                opened.close();
                return null;
            }
            microphone = opened;
            const plugged = await audioInputs().catch(() => []);
            inputs.value = plugged;
            return opened.sampleRate;
        } catch (error) {
            problem.value = problemOf(error);
            return null;
        }
    }

    onScopeDispose(() => {
        disposed = true;
        close();
    });

    return { problem, level, inputs, inputId, listen, close };
}
