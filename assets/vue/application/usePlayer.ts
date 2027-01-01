import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import type { Span } from '../domain/tabLayout.ts';
import { silentPlayback, soundPlayback } from '../infrastructure/playback.ts';

const SHORTEST_LOOP = 0.25;

export type Player = ReturnType<typeof usePlayer>;

export function usePlayer() {
    const time = ref(0);
    const playing = ref(false);
    const speed = ref(1);
    const duration = ref(0);
    const muted = ref(false);
    const span = shallowRef<Span | null>(null);
    let playback = silentPlayback(0);
    let frame = 0;

    function pause(): void {
        cancelAnimationFrame(frame);
        playback.pause();
        playing.value = false;
    }

    function follow(): void {
        const now = playback.time();
        if (span.value && now >= span.value.end) playback.seek(span.value.start);
        time.value = playback.time();
        if (time.value >= duration.value) {
            pause();
            return;
        }
        frame = requestAnimationFrame(follow);
    }

    function seek(target: number): void {
        const within = Math.min(duration.value, Math.max(0, target));
        playback.seek(within);
        time.value = within;
    }

    async function play(): Promise<void> {
        if (time.value >= duration.value) seek(span.value?.start ?? 0);
        await playback.play();
        playing.value = true;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(follow);
    }

    function load(sound: Blob | null, length: number): void {
        pause();
        playback.close();
        playback = sound ? soundPlayback(sound, length) : silentPlayback(length);
        playback.setSpeed(speed.value);
        playback.setMuted(muted.value);
        duration.value = length;
        span.value = null;
        time.value = 0;
    }

    const loop = computed({
        get: () => span.value,
        set: (next: Span | null) => { span.value = next && next.end - next.start >= SHORTEST_LOOP ? next : null; },
    });

    watch(speed, (next) => playback.setSpeed(next), { flush: 'sync' });
    watch(muted, (next) => playback.setMuted(next), { flush: 'sync' });

    onScopeDispose(() => {
        pause();
        playback.close();
    });

    return { time, playing, speed, muted, duration, loop, load, play, pause, seek };
}
