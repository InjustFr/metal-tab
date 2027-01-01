import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, type EffectScope } from 'vue';
import { usePlayer } from './usePlayer.ts';

let scope: EffectScope;

const player = (duration: number) => {
    const made = scope.run(() => usePlayer());
    if (!made) throw new Error();
    made.load(null, duration);
    return made;
};

describe('player', () => {
    beforeEach(() => {
        scope = effectScope();
        vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    });
    afterEach(() => {
        scope.stop();
        vi.useRealTimers();
    });

    it('goes back to the start of the loop when it reaches its end', async () => {
        const it = player(10);
        it.seek(4);
        it.loop.value = { start: 4, end: 5 };
        await it.play();
        vi.advanceTimersByTime(1200);
        expect(it.time.value).toBeGreaterThanOrEqual(4);
        expect(it.time.value).toBeLessThan(5);
        expect(it.playing.value).toBe(true);
    });

    it('stops at the end and starts again from the beginning', async () => {
        const it = player(1);
        await it.play();
        vi.advanceTimersByTime(1500);
        expect(it.playing.value).toBe(false);
        expect(it.time.value).toBe(1);
        await it.play();
        vi.advanceTimersByTime(100);
        expect(it.time.value).toBeLessThan(0.5);
    });

    it('keeps the playhead inside the tab', () => {
        const it = player(10);
        it.seek(-3);
        expect(it.time.value).toBe(0);
        it.seek(30);
        expect(it.time.value).toBe(10);
    });

    it('ignores a loop too short to hear', () => {
        const it = player(10);
        it.loop.value = { start: 4, end: 4.05 };
        expect(it.loop.value).toBeNull();
    });
});
