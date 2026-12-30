// Saves a student's progress to the server without hammering it, and copes with a bad connection.
// Plain code with no React and no real timers, so every behaviour can be tested.

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'closed' | 'signedOut';
export type SendResult = 'ok' | 'retry' | 'closed' | 'auth';

export interface SyncDeps<S> {
  send(snapshot: S, opts: { keepalive: boolean }): Promise<SendResult>;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  onStatus(status: SyncStatus): void;
}

export interface SyncOptions {
  debounceMs: number; // wait this long after the last change before saving
  followUpMs: number; // if more changes arrived while saving, save again after this long
  backoffMs: number[]; // delays between retries while offline
}
export const DEFAULT_SYNC: SyncOptions = { debounceMs: 2000, followUpMs: 500, backoffMs: [2000, 4000, 8000, 16000, 30000] };

// Maps the server's reply to what the engine should do next.
export function classifyStatus(status: number): SendResult {
  if (status >= 200 && status < 300) return 'ok';
  if (status === 401) return 'auth';
  if (status === 404 || status === 409 || status === 410) return 'closed'; // the test is over or gone
  return 'retry'; // 400, 429, 5xx and anything unexpected: try again later
}

export class SyncEngine<S> {
  private latest: S | null = null;
  private latestVersion = 0;
  private savedVersion = 0;
  private inFlight = false;
  private timer: unknown = null;
  private failures = 0;
  private stopped = false;
  private status: SyncStatus = 'idle';

  constructor(
    private deps: SyncDeps<S>,
    private opts: SyncOptions = DEFAULT_SYNC,
  ) {}

  /** Call on every change. Saves after a short quiet period. */
  update(snapshot: S): void {
    if (this.stopped) return;
    this.latest = snapshot;
    this.latestVersion++;
    this.schedule(this.opts.debounceMs);
  }

  /** Save right now (for example when the tab is being hidden or closed). */
  async flushNow(keepalive = false): Promise<void> {
    this.clearTimer();
    await this.attempt(keepalive);
  }

  stop(): void {
    this.stopped = true;
    this.clearTimer();
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      this.deps.clearTimer(this.timer);
      this.timer = null;
    }
  }

  private schedule(ms: number): void {
    this.clearTimer();
    this.timer = this.deps.setTimer(() => {
      this.timer = null;
      void this.attempt(false);
    }, ms);
  }

  private setStatus(s: SyncStatus): void {
    if (s !== this.status) {
      this.status = s;
      this.deps.onStatus(s);
    }
  }

  private async attempt(keepalive: boolean): Promise<void> {
    if (this.stopped || this.latest === null || this.inFlight) return;
    if (this.savedVersion === this.latestVersion) return; // nothing new to save
    this.inFlight = true;
    this.setStatus('saving');
    const version = this.latestVersion;
    let result: SendResult;
    try {
      result = await this.deps.send(this.latest, { keepalive });
    } catch {
      result = 'retry';
    }
    this.inFlight = false;
    if (this.stopped) return;

    if (result === 'ok') {
      this.failures = 0;
      this.savedVersion = version;
      if (this.latestVersion !== version) this.schedule(this.opts.followUpMs); // changed while saving
      else this.setStatus('saved');
    } else if (result === 'retry') {
      this.failures++;
      this.setStatus('offline');
      this.schedule(this.opts.backoffMs[Math.min(this.failures - 1, this.opts.backoffMs.length - 1)]);
    } else if (result === 'closed') {
      this.stopped = true;
      this.setStatus('closed');
    } else {
      this.stopped = true;
      this.setStatus('signedOut');
    }
  }
}

// Sends the final submission, trying a few times if the connection is poor.
export async function submitWithRetry(
  send: () => Promise<SendResult>,
  sleep: (ms: number) => Promise<void>,
  delays: number[] = [1000, 2000, 4000],
): Promise<'ok' | 'failed' | 'auth'> {
  for (let i = 0; i <= delays.length; i++) {
    let r: SendResult;
    try {
      r = await send();
    } catch {
      r = 'retry';
    }
    if (r === 'ok' || r === 'closed') return 'ok'; // 'closed' means the server already finished this test
    if (r === 'auth') return 'auth';
    if (i < delays.length) await sleep(delays[i]);
  }
  return 'failed';
}
