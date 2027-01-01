import { readRecording, type Recording } from '../infrastructure/recording.ts';

export type { Recording } from '../infrastructure/recording.ts';

export const attachRecording = (file: File): Promise<Recording | null> => readRecording(file).catch(() => null);
