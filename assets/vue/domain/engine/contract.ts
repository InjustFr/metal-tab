export type Tuning = readonly number[];

export interface TabNote {
    readonly start: number;
    readonly end: number;
    readonly string: number;
    readonly fret: number;
    readonly palmMuted: boolean;
    readonly bend: number;
    readonly confidence: number;
}

export interface Tab {
    readonly tuning: Tuning;
    readonly notes: readonly TabNote[];
}

export type Progress = (share: number) => void;

export interface TranscribeOptions {
    readonly tuning?: Tuning;
}

export interface Transcriber {
    transcribe(
        samples: Float32Array,
        sampleRate: number,
        options?: TranscribeOptions,
        onProgress?: Progress,
    ): Promise<Tab>;
}

export type Mark = 'right' | 'early' | 'late' | 'wrong' | 'missed';

export interface NoteMark {
    readonly noteIndex: number;
    readonly mark: Mark;
    readonly unsure: boolean;
    readonly deviationMs: number | null;
    readonly heardPitch: number | null;
    readonly heardString: number | null;
    readonly confidence: number;
}

export interface ExtraNote {
    readonly start: number;
    readonly pitch: number;
    readonly confidence: number;
}

export interface Take {
    readonly latency: number;
    readonly marks: readonly NoteMark[];
    readonly extras: readonly ExtraNote[];
}

export interface JudgeOptions {
    readonly latency?: number;
    readonly from?: number;
    readonly to?: number;
    readonly speed?: number;
}

export interface LiveTake {
    push(samples: Float32Array): Promise<readonly NoteMark[]>;
    finish(): Promise<Take>;
}

export interface Coach {
    judge(tab: Tab, takeSamples: Float32Array, sampleRate: number, options?: JudgeOptions): Promise<Take>;
    listen(tab: Tab, sampleRate: number, options?: JudgeOptions): LiveTake;
}

export const ENGINE_SAMPLE_RATE = 22050;
export const HOP = 256;
export const WINDOWS = [8192, 2048, 512] as const;
export const BINS_PER_SEMITONE = 3;
export const LOWEST_BIN_MIDI = 24;
export const BIN_COUNT = 288;
export const LOWEST_PITCH = 24;
export const PITCH_COUNT = 72;
export const STRING_COUNT = 8;

export interface Spectrogram {
    readonly frames: number;
    readonly data: Float32Array;
}

export interface Activations {
    readonly frames: number;
    readonly onset: Float32Array;
    readonly sustain: Float32Array;
    readonly string: Float32Array;
    readonly palmMute: Float32Array;
}

export interface NoteModel {
    activate(spectrogram: Spectrogram): Promise<Activations>;
}
