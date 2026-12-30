// Small helpers for talking to our own server from the browser.

export interface ApiResult<T> {
  ok: boolean;
  status: number; // 0 means the request never reached the server
  data: T | null;
}

async function call<T>(method: string, url: string, body?: unknown, opts: { signal?: AbortSignal; keepalive?: boolean } = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      signal: opts.signal,
      keepalive: opts.keepalive,
    });
    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

export const apiGet = <T,>(url: string, signal?: AbortSignal) => call<T>('GET', url, undefined, { signal });
export const apiSend = <T,>(method: 'POST' | 'PUT', url: string, body?: unknown, opts?: { keepalive?: boolean }) => call<T>(method, url, body, opts);
