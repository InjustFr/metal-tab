import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import type { Coach, LiveTake, NoteMark, Tab, Take } from '../domain/engine/contract.ts';
import type { PlayedTake } from '../domain/library.ts';
import type { Span } from '../domain/tabLayout.ts';
import { takeUntil } from '../domain/takeSummary.ts';
import { useMicrophone, type OpenMicrophone } from './useMicrophone.ts';
import type { Player } from './usePlayer.ts';

export type PracticePhase = 'idle' | 'opening' | 'countIn' | 'listening' | 'judging' | 'done';

export type Practice = ReturnType<typeof usePractice>;

const COUNT_IN_SECONDS = 3;
const TAIL_MS = 400;

const inSeconds = (milliseconds: number): Promise<void> => new Promise((resolve) => { setTimeout(resolve, milliseconds); });

export function usePractice(coach: Coach, player: Player, tabOf: () => Tab, onTake: (take: PlayedTake) => void, open?: OpenMicrophone) {
    const { problem: microphoneProblem, level, listen, close } = useMicrophone(open);
    const phase = ref<PracticePhase>('idle');
    const leadIn = ref(0);
    const marks = shallowRef<ReadonlyMap<number, NoteMark>>(new Map());
    const take = shallowRef<Take | null>(null);
    const judgingFailed = ref(false);
    let live: LiveTake | null = null;
    let judged: Promise<unknown> = Promise.resolve();
    let passage: Span | null = null;
    let startedAt = 0;
    let frame = 0;

    const problem = computed(() => microphoneProblem.value ?? (judgingFailed.value ? 'failed' : null));

    function hear(samples: Float32Array): void {
        const listening = live;
        if (!listening) return;
        judged = judged.then(() => listening.push(samples)).then((heard) => {
            if (heard.length > 0) marks.value = new Map([...marks.value, ...heard.map((mark) => [mark.noteIndex, mark] as const)]);
        }).catch(() => { judgingFailed.value = true; });
    }

    function release(): void {
        cancelAnimationFrame(frame);
        player.pause();
        close();
        live = null;
        leadIn.value = 0;
        player.loop.value = passage;
    }

    function cancel(): void {
        release();
        phase.value = 'idle';
    }

    async function stop(): Promise<void> {
        const listening = live;
        if (phase.value !== 'listening' || !listening) {
            if (phase.value === 'countIn') cancel();
            return;
        }
        phase.value = 'judging';
        const stoppedAt = player.time.value;
        player.pause();
        await inSeconds(TAIL_MS);
        release();
        await judged;
        try {
            const heard = takeUntil(await listening.finish(), tabOf().notes, stoppedAt);
            take.value = heard;
            marks.value = new Map(heard.marks.map((mark) => [mark.noteIndex, mark]));
            player.seek(startedAt);
            phase.value = 'done';
            onTake({ ...heard, speed: player.speed.value });
        } catch {
            judgingFailed.value = true;
            phase.value = 'idle';
        }
    }

    async function begin(sampleRate: number, from: number, to: number): Promise<void> {
        leadIn.value = 0;
        live = coach.listen(tabOf(), sampleRate, { from, to, speed: player.speed.value });
        phase.value = 'listening';
        await player.play();
    }

    async function start(): Promise<void> {
        phase.value = 'opening';
        judgingFailed.value = false;
        take.value = null;
        marks.value = new Map();
        judged = Promise.resolve();
        const sampleRate = await listen(hear);
        if (sampleRate === null) {
            phase.value = 'idle';
            return;
        }
        passage = player.loop.value;
        const from = passage?.start ?? (player.time.value >= player.duration.value ? 0 : player.time.value);
        const to = passage?.end ?? player.duration.value;
        player.pause();
        player.loop.value = null;
        startedAt = from;
        player.seek(from);
        phase.value = 'countIn';
        leadIn.value = COUNT_IN_SECONDS;
        const startsAt = performance.now() + COUNT_IN_SECONDS * 1000;
        const count = (): void => {
            leadIn.value = Math.max(0, (startsAt - performance.now()) / 1000);
            if (leadIn.value > 0) frame = requestAnimationFrame(count);
            else void begin(sampleRate, from, to).catch(() => {
                cancel();
                judgingFailed.value = true;
            });
        };
        frame = requestAnimationFrame(count);
    }

    watch([player.playing, player.time], ([playing, time]) => {
        const over = !playing || (passage !== null && time >= passage.end);
        if (phase.value === 'listening' && over) void stop();
    });

    watch(tabOf, () => {
        take.value = null;
        marks.value = new Map();
    });

    onScopeDispose(release);

    return { phase, leadIn, marks, take, level, problem, start, stop };
}
