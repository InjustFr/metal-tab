import type { Tab, Take } from './engine/contract.ts';
import type { TakeSummary } from './takeSummary.ts';

export interface TabCard {
    readonly id: string;
    readonly name: string;
    readonly tuning: readonly number[];
    readonly noteCount: number;
    readonly updatedAt: string;
}

export interface SavedTab {
    readonly id: string;
    readonly name: string;
    readonly tab: Tab;
}

export interface PlayedTake extends Take {
    readonly speed: number;
}

export interface PastTake {
    readonly id: string;
    readonly playedAt: string;
    readonly speed: number;
    readonly summary: TakeSummary;
}

export interface TabLibrary {
    list(): Promise<readonly TabCard[]>;
    open(id: string): Promise<SavedTab>;
    save(name: string, tab: Tab): Promise<string>;
    correct(id: string, tab: Tab): Promise<void>;
    rename(id: string, name: string): Promise<void>;
    remove(id: string): Promise<void>;
    recordTake(id: string, take: PlayedTake): Promise<void>;
    takes(id: string): Promise<readonly PastTake[]>;
}
