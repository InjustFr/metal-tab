const PREFIX = 'metal-tab:';

export function readStored(key: string): unknown {
    try {
        const raw = localStorage.getItem(PREFIX + key);
        return raw === null ? null : JSON.parse(raw);
    } catch {
        return null;
    }
}

export function writeStored(key: string, value: unknown): boolean {
    try {
        if (value === null) localStorage.removeItem(PREFIX + key);
        else localStorage.setItem(PREFIX + key, JSON.stringify(value));
        return true;
    } catch {
        return false;
    }
}
