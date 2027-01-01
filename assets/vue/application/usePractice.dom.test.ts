import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, type EffectScope } from 'vue';
import type { Coach, JudgeOptions, NoteMark, Tab, Take } from '../domain/engine/contract.ts';
import { STANDARD_TUNING } from '../domain/tab.ts';
import { usePlayer, type Player } from './usePlayer.ts';
import { usePractice } from './usePractice.ts';
import type { OpenMicrophone } from './useMicrophone.ts';

const note = (start: number) => ({ start, end: start + 0.2, string: 6, fret: 0, palmMuted: false, bend: 0, confidence: 1 });
const tab: Tab = { tuning: STANDARD_TUNING, notes: [note(0), note(1), note(5)] };
const right = (noteIndex: number): NoteMark => ({ noteIndex, mark: 'right', unsure: false, deviationMs: 3, heardPitch: 40, heardString: 6, confidence: 1 });
const whole: Take = { latency: 0.05, marks: [right(0), right(1), { ...right(2), mark: 'missed' }], extras: [] };

let scope: EffectScope;
let hear: (samples: Float32Array) => void;
let options: JudgeOptions | undefined;
let pushed: number;
const closed = vi.fn();

const coach: Coach = {
    judge: () => Promise.resolve(whole),
    listen: (_tab, _rate, given) => {
        options = given;
        return {
            push: () => Promise.resolve([right(pushed++)]),
            finish: () => Promise.resolve(whole),
        };
    },
};
const open: OpenMicrophone = (_id, onSamples) => {
    hear = onSamples;
    return Promise.resolve({ sampleRate: 48000, close: closed });
};
const practising = (microphone = open) => {
    const made = scope.run(() => {
        const player: Player = usePlayer();
        player.load(null, 6);
        const done = vi.fn();
        return { player, done, practice: usePractice(coach, player, () => tab, done, microphone) };
    });
    if (!made) throw new Error();
    return made;
};

describe('practice', () => {
    beforeEach(() => {
        scope = effectScope();
        pushed = 0;
        closed.mockClear();
        vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'] });
    });
    afterEach(() => {
        scope.stop();
        vi.useRealTimers();
    });

    it('counts in, then shows each mark as it is heard', async () => {
        const { practice, player } = practising();
        await practice.start();
        expect(practice.leadIn.value).toBeGreaterThan(2.5);
        hear(new Float32Array(10));
        await vi.advanceTimersByTimeAsync(3100);
        expect(practice.phase.value).toBe('listening');
        expect(player.playing.value).toBe(true);
        expect(practice.marks.value.size).toBe(0);
        hear(new Float32Array(10));
        await vi.advanceTimersByTimeAsync(20);
        expect(practice.marks.value.get(0)?.mark).toBe('right');
    });

    it('judges only what was played when stopped early, and closes the microphone', async () => {
        const { practice, player, done } = practising();
        await practice.start();
        await vi.advanceTimersByTimeAsync(3000 + 2000);
        void practice.stop();
        await vi.advanceTimersByTimeAsync(500);
        expect(closed).toHaveBeenCalled();
        expect(done.mock.calls[0]?.[0]).toMatchObject({ marks: [{ noteIndex: 0 }, { noteIndex: 1 }], speed: 1 });
        expect(practice.phase.value).toBe('done');
        expect(player.time.value).toBe(0);
    });

    it('plays the chosen passage once and keeps it chosen', async () => {
        const { practice, player, done } = practising();
        player.loop.value = { start: 1, end: 2 };
        player.speed.value = 0.5;
        await practice.start();
        await vi.advanceTimersByTimeAsync(3000 + 3500);
        expect(options).toMatchObject({ from: 1, to: 2, speed: 0.5 });
        expect(done).toHaveBeenCalledOnce();
        expect(player.loop.value).toEqual({ start: 1, end: 2 });
    });

    it('says the microphone is refused and stays ready', async () => {
        const { practice } = practising(() => Promise.reject(new DOMException('', 'NotAllowedError')));
        await practice.start();
        expect(practice.problem.value).toBe('refused');
        expect(practice.phase.value).toBe('idle');
    });
});
