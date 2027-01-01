export interface Microphone {
    readonly sampleRate: number;
    close(): void;
}

export interface AudioInput {
    readonly id: string;
    readonly label: string;
}

const CAPTURE = `
class Capture extends AudioWorkletProcessor {
    constructor() {
        super();
        this.block = new Float32Array(2048);
        this.filled = 0;
    }
    process([channels]) {
        const length = channels[0]?.length ?? 0;
        for (let at = 0; at < length; at++) {
            this.block[this.filled++] = channels.reduce((sum, channel) => sum + channel[at], 0);
            if (this.filled === this.block.length) {
                this.port.postMessage(this.block);
                this.filled = 0;
            }
        }
        return true;
    }
}
registerProcessor('capture', Capture);
`;

async function captureNode(context: AudioContext): Promise<AudioWorkletNode> {
    const url = URL.createObjectURL(new Blob([CAPTURE], { type: 'text/javascript' }));
    try {
        await context.audioWorklet.addModule(url);
    } finally {
        URL.revokeObjectURL(url);
    }
    return new AudioWorkletNode(context, 'capture', { numberOfOutputs: 0 });
}

export async function openMicrophone(inputId: string | null, onSamples: (samples: Float32Array) => void): Promise<Microphone> {
    const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            ...(inputId === null ? {} : { deviceId: { exact: inputId } }),
        },
    });
    const context = new AudioContext();
    const close = () => {
        stream.getTracks().forEach((track) => track.stop());
        void context.close();
    };
    try {
        const node = await captureNode(context);
        node.port.onmessage = ({ data }: MessageEvent<unknown>) => {
            if (data instanceof Float32Array) onSamples(data);
        };
        context.createMediaStreamSource(stream).connect(node);
        await context.resume();
    } catch (error) {
        close();
        throw error;
    }
    return { sampleRate: context.sampleRate, close };
}

export async function audioInputs(): Promise<AudioInput[]> {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
        .filter(({ kind, deviceId, label }) => kind === 'audioinput' && deviceId !== '' && label !== '')
        .map(({ deviceId, label }) => ({ id: deviceId, label }));
}
