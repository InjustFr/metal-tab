const HEADER = 44;

export function wavBlob(samples: Float32Array, sampleRate: number): Blob {
    const view = new DataView(new ArrayBuffer(HEADER + samples.length * 2));
    const text = (at: number, value: string) => new TextEncoder().encode(value).forEach((letter, index) => view.setUint8(at + index, letter));
    text(0, 'RIFF');
    view.setUint32(4, HEADER - 8 + samples.length * 2, true);
    text(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, 'data');
    view.setUint32(40, samples.length * 2, true);
    samples.forEach((sample, index) => view.setInt16(HEADER + index * 2, Math.max(-1, Math.min(1, sample)) * 32767, true));
    return new Blob([view], { type: 'audio/wav' });
}
