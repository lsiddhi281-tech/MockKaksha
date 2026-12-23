import { describe, it, expect } from 'vitest';
import { createInitialState, reducer } from '../components/exam/examState';
import { storageKey } from '../components/exam/persist';
import {
  attemptStatus, buildMeta, collectSeen, listMetas, loadMeta, metaKey, msLeft, newAttemptId, parseMeta, saveMeta,
  summariseAttempts, type AttemptMeta, type StorageLike,
} from '../lib/attempts';

class FakeStorage implements StorageLike {
  private m = new Map<string, string>();
  fail = false;
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.fail) throw new Error('full'); this.m.set(k, v); }
}

const NOW = 1_700_000_000_000;
const make = (over: Partial<AttemptMeta> = {}): AttemptMeta => ({
  ...buildMeta({ id: 'attempt-0001', now: NOW, mode: 'mock', title: 'CS mock', branch: 'CS', blueprintId: 'cs-full', seed: 42, questionIds: ['q1', 'q2', 'q3'], durationMinutes: 180, warnings: [] }),
  ...over,
});

describe('buildMeta', () => {
  it('the clock starts at the click: endsAt is now plus the duration', () => {
    const m = make();
    expect(m.createdAt).toBe(NOW);
    expect(m.endsAt).toBe(NOW + 180 * 60_000);
  });
});

describe('newAttemptId', () => {
  it('makes ids that are safe in addresses and unique', () => {
    const a = newAttemptId();
    const b = newAttemptId();
    expect(/^[A-Za-z0-9-]{6,64}$/.test(a)).toBe(true);
    expect(a).not.toBe(b);
  });
});

describe('parseMeta', () => {
  it('round-trips', () => expect(parseMeta(JSON.stringify(make()))).toEqual(make()));
  it('rejects missing and damaged data', () => {
    expect(parseMeta(null)).toBeNull();
    expect(parseMeta('')).toBeNull();
    expect(parseMeta('{oops')).toBeNull();
    expect(parseMeta('[]')).toBeNull();
  });
  it('rejects bad fields', () => {
    const bad = (o: Record<string, unknown>) => parseMeta(JSON.stringify({ ...make(), ...o }));
    expect(bad({ id: '../etc' })).toBeNull();
    expect(bad({ id: 'a b c d e f' })).toBeNull();
    expect(bad({ mode: 'exam' })).toBeNull();
    expect(bad({ branch: 'EE' })).toBeNull();
    expect(bad({ questionIds: [] })).toBeNull();
    expect(bad({ questionIds: [1, 2] })).toBeNull();
    expect(bad({ durationMinutes: 0 })).toBeNull();
    expect(bad({ endsAt: 'soon' })).toBeNull();
    expect(bad({ blueprintId: 7 })).toBeNull();
  });
  it('allows a practice test with no blueprint', () => {
    expect(parseMeta(JSON.stringify(make({ mode: 'practice', blueprintId: null })))?.blueprintId).toBeNull();
  });
});

describe('saving and loading', () => {
  it('saves and loads by id', () => {
    const st = new FakeStorage();
    expect(saveMeta(st, make())).toBe(true);
    expect(loadMeta(st, 'attempt-0001')).toEqual(make());
  });
  it('unknown or unsafe ids give null', () => {
    const st = new FakeStorage();
    saveMeta(st, make());
    expect(loadMeta(st, 'attempt-9999')).toBeNull();
    expect(loadMeta(st, '../x')).toBeNull();
    expect(loadMeta(st, '')).toBeNull();
  });
  it('a failing storage is reported, not thrown', () => {
    const st = new FakeStorage();
    st.fail = true;
    expect(saveMeta(st, make())).toBe(false);
  });
  it('a record saved under the wrong key is ignored', () => {
    const st = new FakeStorage();
    st.setItem(metaKey('attempt-0002'), JSON.stringify(make({ id: 'attempt-0001' })));
    expect(loadMeta(st, 'attempt-0002')).toBeNull();
  });
});

describe('listMetas', () => {
  it('lists newest first and ignores other keys and damaged records', () => {
    const st = new FakeStorage();
    saveMeta(st, make({ id: 'attempt-old1', createdAt: NOW - 5000 }));
    saveMeta(st, make({ id: 'attempt-new1', createdAt: NOW }));
    st.setItem('something-else', 'x');
    st.setItem(metaKey('attempt-bad1'), '{oops');
    expect(listMetas(st).map((m) => m.id)).toEqual(['attempt-new1', 'attempt-old1']);
  });
  it('an empty storage gives an empty list', () => expect(listMetas(new FakeStorage())).toEqual([]));
});

describe('attemptStatus and msLeft', () => {
  const meta = make();
  const base = () => createInitialState(meta.id, meta.questionIds, meta.endsAt);
  it('running before the end time', () => {
    expect(attemptStatus(meta, null, NOW + 1000)).toBe('running');
    expect(msLeft(meta, null, NOW + 1000)).toBe(180 * 60_000 - 1000);
  });
  it('time is up at and after the end time', () => {
    expect(attemptStatus(meta, null, meta.endsAt)).toBe('timeUp');
    expect(msLeft(meta, null, meta.endsAt + 5000)).toBe(0);
  });
  it('submitted wins, even if time is also up', () => {
    const s = reducer(base(), { type: 'submit' });
    expect(attemptStatus(meta, s, meta.endsAt + 1)).toBe('submitted');
  });
  it('a saved exam state decides the end time', () => {
    const later = { ...base(), endsAt: meta.endsAt + 60_000 };
    expect(attemptStatus(meta, later, meta.endsAt + 1000)).toBe('running');
  });
});

describe('summariseAttempts', () => {
  it('joins each test with its saved state', () => {
    const st = new FakeStorage();
    const a = make({ id: 'attempt-aaaa', createdAt: NOW });
    const b = make({ id: 'attempt-bbbb', createdAt: NOW - 1000 });
    saveMeta(st, a);
    saveMeta(st, b);
    const submitted = reducer(createInitialState(b.id, b.questionIds, b.endsAt), { type: 'submit' });
    st.setItem(storageKey(b.id), JSON.stringify(submitted));
    const out = summariseAttempts(st, NOW + 1000);
    expect(out.map((o) => [o.meta.id, o.status])).toEqual([['attempt-aaaa', 'running'], ['attempt-bbbb', 'submitted']]);
  });
  it('damaged saved state is treated as not started', () => {
    const st = new FakeStorage();
    const a = make({ id: 'attempt-aaaa' });
    saveMeta(st, a);
    st.setItem(storageKey(a.id), '{oops');
    expect(summariseAttempts(st, NOW)[0].status).toBe('running');
  });
});

describe('collectSeen', () => {
  it('collects every question id from every test', () => {
    const seen = collectSeen([make({ questionIds: ['a', 'b'] }), make({ questionIds: ['b', 'c'] })]);
    expect([...seen].sort()).toEqual(['a', 'b', 'c']);
  });
});
