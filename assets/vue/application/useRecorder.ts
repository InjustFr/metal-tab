import { computed, ref } from 'vue';
import { fromSamples, type Recording } from '../infrastructure/recording.ts';
import { useMicrophone } from './useMicrophone.ts';

const LONGEST_SECONDS = 600;

const joined = (blocks: readonly Float32Array[]): Float32Array => {
    const samples = new Float32Array(blocks.reduce((length, block) => length + block.length, 0));
    let at = 0;
    for (const block of blocks) {
        samples.set(block, at);
        at += block.length;
    }
    return samples;
};

export function useRecorder(onDone: (recording: Recording) => void, nameOf: () => string) {
    const { problem, level, listen, close } = useMicrophone();
    const sampleRate = ref<number | null>(null);
    const length = ref(0);
    const opening = ref(false);
    let blocks: Float32Array[] = [];

    const recording = computed(() => sampleRate.value !== null);
    const seconds = computed(() => (sampleRate.value === null ? 0 : length.value / sampleRate.value));

    function stop(): void {
        const rate = sampleRate.value;
        close();
        sampleRate.value = null;
        if (rate !== null && length.value > 0) onDone(fromSamples(nameOf(), joined(blocks), rate));
        blocks = [];
    }

    async function start(): Promise<void> {
        blocks = [];
        length.value = 0;
        opening.value = true;
        const rate = await listen((samples) => {
            blocks.push(samples);
            length.value += samples.length;
            if (seconds.value >= LONGEST_SECONDS) stop();
        });
        sampleRate.value = rate;
        opening.value = false;
    }

    return { problem, level, recording, opening, seconds, start, stop };
}
