export interface Playback {
    readonly duration: number;
    time(): number;
    play(): Promise<void>;
    pause(): void;
    seek(time: number): void;
    setSpeed(speed: number): void;
    setMuted(muted: boolean): void;
    close(): void;
}

export function soundPlayback(sound: Blob, duration: number): Playback {
    const url = URL.createObjectURL(sound);
    const audio = new Audio(url);
    audio.preservesPitch = true;
    return {
        duration,
        time: () => audio.currentTime,
        play: () => audio.play(),
        pause: () => audio.pause(),
        seek: (time) => { audio.currentTime = time; },
        setSpeed: (speed) => { audio.playbackRate = speed; },
        setMuted: (muted) => { audio.muted = muted; },
        close: () => {
            audio.pause();
            audio.removeAttribute('src');
            URL.revokeObjectURL(url);
        },
    };
}

export function silentPlayback(duration: number, now: () => number = () => performance.now() / 1000): Playback {
    let speed = 1;
    let position = 0;
    let startedAt: number | null = null;
    const time = () => Math.min(duration, startedAt === null ? position : position + (now() - startedAt) * speed);
    const settle = () => {
        position = time();
        if (startedAt !== null) startedAt = now();
    };
    return {
        duration,
        time,
        play: () => {
            startedAt ??= now();
            return Promise.resolve();
        },
        pause: () => {
            settle();
            startedAt = null;
        },
        seek: (target) => {
            settle();
            position = target;
        },
        setSpeed: (next) => {
            settle();
            speed = next;
        },
        setMuted: () => {},
        close: () => { startedAt = null; },
    };
}
