import { describe, expect, it } from 'vitest';
import { silentPlayback } from './playback.ts';

describe('playback without a recording', () => {
    it('moves at the chosen speed, holds while paused and stops at the end', async () => {
        let now = 100;
        const playback = silentPlayback(10, () => now);
        await playback.play();
        now += 2;
        expect(playback.time()).toBe(2);
        playback.setSpeed(0.5);
        now += 2;
        expect(playback.time()).toBe(3);
        playback.pause();
        now += 50;
        expect(playback.time()).toBe(3);
        playback.seek(9);
        await playback.play();
        now += 10;
        expect(playback.time()).toBe(10);
    });
});
