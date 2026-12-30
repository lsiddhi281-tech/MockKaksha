import { describe, expect, it } from 'vitest';
import { DEFAULT_SYNC, SyncEngine, classifyStatus, submitWithRetry, type SendResult, type SyncStatus } from '../components/exam/syncEngine';

// A pretend clock and a pretend network, so timing can be controlled exactly.
function setup(results: SendResult[] | ((n: number) => SendResult) = []) {
  let now = 0;
  let nextId = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const sent: { snap: number; keepalive: boolean }[] = [];
  const statuses: SyncStatus[] = [];
  let calls = 0;
  let hold: (() => void) | null = null; // lets a test keep a save "in flight"
  const engine = new SyncEngine<number>({
    send: async (snap, opts) => {
      sent.push({ snap, keepalive: opts.keepalive });
      const n = calls++;
      if (hold !== null) await new Promise<void>((r) => (hold = r));
      return typeof results === 'function' ? results(n) : (results[n] ?? 'ok');
    },
    setTimer: (fn, ms) => {
      const id = nextId++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimer: (h) => void timers.delete(h as number),
    onStatus: (s) => statuses.push(s),
  });
  const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
  const advance = async (ms: number) => {
    const end = now + ms;
    for (;;) {
      const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      now = due[1].at;
      timers.delete(due[0]);
      due[1].fn();
      await settle();
    }
    now = end;
    await settle();
  };
  return { engine, sent, statuses, advance, settle, timers, holdNext: () => { hold = () => {}; }, release: () => { const h = hold; hold = null; h?.(); } };
}

describe('SyncEngine: saving', () => {
  it('waits for a quiet period, then saves only the newest snapshot', async () => {
    const t = setup();
    t.engine.update(1);
    await t.advance(1000);
    t.engine.update(2);
    await t.advance(1000);
    t.engine.update(3);
    await t.advance(1999);
    expect(t.sent).toEqual([]); // still waiting: each change restarts the wait
    await t.advance(1);
    expect(t.sent).toEqual([{ snap: 3, keepalive: false }]);
    expect(t.statuses).toEqual(['saving', 'saved']);
  });
  it('does not save again when nothing changed', async () => {
    const t = setup();
    t.engine.update(1);
    await t.advance(2000);
    await t.engine.flushNow();
    await t.advance(60_000);
    expect(t.sent).toHaveLength(1);
  });
  it('flushNow saves straight away, and can ask for keepalive', async () => {
    const t = setup();
    t.engine.update(7);
    await t.engine.flushNow(true);
    expect(t.sent).toEqual([{ snap: 7, keepalive: true }]);
    expect(t.timers.size).toBe(0); // the waiting timer was cancelled
  });
  it('flushNow with nothing to save does nothing', async () => {
    const t = setup();
    await t.engine.flushNow();
    expect(t.sent).toEqual([]);
  });
  it('a change that arrives while saving is saved right afterwards', async () => {
    const t = setup();
    t.holdNext();
    t.engine.update(1);
    await t.advance(2000); // the save starts and waits
    expect(t.sent).toHaveLength(1);
    t.engine.update(2); // arrives mid-save
    t.release();
    await t.settle();
    await t.advance(DEFAULT_SYNC.followUpMs);
    expect(t.sent.map((s) => s.snap)).toEqual([1, 2]);
    expect(t.statuses[t.statuses.length - 1]).toBe('saved');
  });
});

describe('SyncEngine: a bad connection', () => {
  it('goes offline, retries with growing delays, and recovers', async () => {
    const t = setup(['retry', 'retry', 'retry', 'ok']);
    t.engine.update(1);
    await t.advance(2000);
    expect(t.statuses).toEqual(['saving', 'offline']);
    await t.advance(1999);
    expect(t.sent).toHaveLength(1);
    await t.advance(1); // first retry after 2 s
    expect(t.sent).toHaveLength(2);
    await t.advance(3999);
    expect(t.sent).toHaveLength(2);
    await t.advance(1); // second retry after 4 s
    expect(t.sent).toHaveLength(3);
    await t.advance(8000); // third retry after 8 s: succeeds
    expect(t.sent).toHaveLength(4);
    expect(t.statuses[t.statuses.length - 1]).toBe('saved');
    expect(t.sent.every((s) => s.snap === 1)).toBe(true);
  });
  it('never waits longer than the last delay', async () => {
    const t = setup(() => 'retry');
    t.engine.update(1);
    await t.advance(2000);
    for (const wait of [2000, 4000, 8000, 16000, 30000, 30000, 30000]) await t.advance(wait);
    expect(t.sent.length).toBe(8);
  });
  it('a thrown network error counts as a retry', async () => {
    let n = 0;
    const timers: (() => void)[] = [];
    const e = new SyncEngine<number>({
      send: async () => { if (n++ === 0) throw new Error('network down'); return 'ok'; },
      setTimer: (fn) => (timers.push(fn), timers.length),
      clearTimer: () => {},
      onStatus: () => {},
    });
    e.update(1);
    timers.shift()!();
    for (let i = 0; i < 10; i++) await Promise.resolve();
    expect(n).toBe(1);
    expect(timers.length).toBe(1); // a retry is scheduled
  });
  it('new changes while offline are sent with the next attempt', async () => {
    const t = setup(['retry', 'ok']);
    t.engine.update(1);
    await t.advance(2000);
    t.engine.update(2);
    await t.advance(2000);
    expect(t.sent.map((s) => s.snap)).toEqual([1, 2]);
    expect(t.statuses[t.statuses.length - 1]).toBe('saved');
  });
});

describe('SyncEngine: ending', () => {
  it('stops for good when the server says the test is over', async () => {
    const t = setup(['closed']);
    t.engine.update(1);
    await t.advance(2000);
    expect(t.statuses[t.statuses.length - 1]).toBe('closed');
    t.engine.update(2);
    await t.advance(60_000);
    expect(t.sent).toHaveLength(1);
  });
  it('stops and reports when the student is signed out', async () => {
    const t = setup(['auth']);
    t.engine.update(1);
    await t.advance(2000);
    expect(t.statuses[t.statuses.length - 1]).toBe('signedOut');
    await t.advance(60_000);
    expect(t.sent).toHaveLength(1);
  });
  it('stop() cancels everything', async () => {
    const t = setup();
    t.engine.update(1);
    t.engine.stop();
    await t.advance(60_000);
    await t.engine.flushNow();
    expect(t.sent).toEqual([]);
  });
});

describe('classifyStatus', () => {
  it('maps replies to actions', () => {
    for (const s of [200, 201, 204]) expect(classifyStatus(s)).toBe('ok');
    expect(classifyStatus(401)).toBe('auth');
    for (const s of [404, 409, 410]) expect(classifyStatus(s)).toBe('closed');
    for (const s of [400, 413, 429, 500, 502, 503, 0]) expect(classifyStatus(s)).toBe('retry');
  });
});

describe('submitWithRetry', () => {
  const sleeps: number[] = [];
  const sleep = async (ms: number) => void sleeps.push(ms);
  const run = (results: SendResult[]) => {
    sleeps.length = 0;
    let n = 0;
    return submitWithRetry(async () => results[n++] ?? 'retry', sleep);
  };
  it('succeeds first time', async () => {
    expect(await run(['ok'])).toBe('ok');
    expect(sleeps).toEqual([]);
  });
  it('retries with growing waits', async () => {
    expect(await run(['retry', 'retry', 'ok'])).toBe('ok');
    expect(sleeps).toEqual([1000, 2000]);
  });
  it('gives up after four tries', async () => {
    expect(await run(['retry', 'retry', 'retry', 'retry'])).toBe('failed');
    expect(sleeps).toEqual([1000, 2000, 4000]);
  });
  it('treats "already closed" as done', async () => {
    expect(await run(['retry', 'closed'])).toBe('ok');
  });
  it('stops at once when signed out', async () => {
    expect(await run(['auth'])).toBe('auth');
    expect(sleeps).toEqual([]);
  });
  it('a thrown error counts as a retry', async () => {
    let n = 0;
    const r = await submitWithRetry(async () => { if (n++ === 0) throw new Error('x'); return 'ok'; }, sleep);
    expect(r).toBe('ok');
  });
});
