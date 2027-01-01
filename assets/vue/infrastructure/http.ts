const TIMEOUT_MS = 30000;
const KEEPALIVE_LIMIT = 60000;

export class ApiError extends Error {
    readonly status: number;

    constructor(status: number) {
        super(`HTTP ${status}`);
        this.status = status;
    }
}

export async function send(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: unknown): Promise<unknown> {
    const json = body === undefined ? null : JSON.stringify(body);
    const response = await fetch(url, {
        method,
        headers: { Accept: 'application/json', ...(json === null ? {} : { 'Content-Type': 'application/json' }) },
        body: json,
        keepalive: json !== null && new TextEncoder().encode(json).length < KEEPALIVE_LIMIT,
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new ApiError(response.status);
    return response.status === 204 ? null : response.json();
}
