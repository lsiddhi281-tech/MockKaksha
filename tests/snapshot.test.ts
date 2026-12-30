import { describe, expect, it } from 'vitest';
import { createInitialState, reducer } from '../components/exam/examState';
import { emptySnapshot, sanitizeSnapshot, snapshotToState, stateToSnapshot } from '../lib/snapshot';

const qs = [
  { id: 'q1', type: 'MCQ' as const, options: ['a', 'b', 'c', 'd'] },
  { id: 'q2', type: 'MSQ' as const, options: ['a', 'b', 'c', 'd'] },
  { id: 'q3', type: 'NAT' as const, options: undefined },
];
const good = (over: object = {}) => ({ current: 1, answers: {}, marked: {}, visited: {}, timeSpent: {}, enteredAt: 5, ...over });
const clean = (raw: unknown) => sanitizeSnapshot(raw, qs, 3_600_000);

describe('stateToSnapshot and snapshotToState', () => {
  it('round-trips the progress of a test', () => {
    let s = createInitialState('a1', ['q1', 'q2', 'q3'], 99_000);
    s = reducer(s, { type: 'enter', now: 1000 });
    s = reducer(s, { type: 'answer', id: 'q1', value: [2] });
    s = reducer(s, { type: 'mark', id: 'q1', value: true });
    s = reducer(s, { type: 'goto', index: 2, now: 4000 });
    s = reducer(s, { type: 'answer', id: 'q3', value: '4.5' });
    const back = snapshotToState({ attemptId: 'a1', questionIds: ['q1', 'q2', 'q3'], endsAt: 99_000 }, stateToSnapshot(s));
    expect(back.answers).toEqual({ q1: [2], q3: '4.5' });
    expect(back.marked).toEqual({ q1: true });
    expect(back.current).toBe(2);
    expect(back.timeSpent).toEqual({ q1: 3000 });
    expect(back.enteredAt).toBe(4000);
    expect(back.submitted).toBe(false);
    expect(back.endsAt).toBe(99_000);
  });
  it('leaves out empty answers and false marks', () => {
    let s = createInitialState('a1', ['q1'], 1);
    s = reducer(s, { type: 'answer', id: 'q1', value: [1] });
    s = reducer(s, { type: 'clear', id: 'q1' });
    s = reducer(s, { type: 'mark', id: 'q1', value: true });
    s = reducer(s, { type: 'mark', id: 'q1', value: false });
    const snap = stateToSnapshot(s);
    expect(snap.answers).toEqual({});
    expect(snap.marked).toEqual({});
  });
  it('a test with no saved progress starts fresh on question 1', () => {
    const s = snapshotToState({ attemptId: 'a', questionIds: ['q1', 'q2'], endsAt: 5 }, null);
    expect(s.current).toBe(0);
    expect(s.visited).toEqual({ q1: true });
    expect(s.enteredAt).toBe(0);
  });
  it('the question on screen always counts as visited, and a bad position is corrected', () => {
    const snap = { ...emptySnapshot(), current: 99 };
    const s = snapshotToState({ attemptId: 'a', questionIds: ['q1', 'q2'], endsAt: 5 }, snap);
    expect(s.current).toBe(1);
    expect(s.visited.q2).toBe(true);
  });
});

describe('sanitizeSnapshot: good data', () => {
  it('keeps valid answers of every type', () => {
    const r = clean(good({ answers: { q1: [2], q2: [3, 0], q3: ' -4.5 ' } }));
    expect(r?.answers).toEqual({ q1: [2], q2: [0, 3], q3: '-4.5' });
  });
  it('keeps marks, visits, times and position', () => {
    const r = clean(good({ marked: { q1: true, q2: false }, visited: { q1: true }, timeSpent: { q1: 1500 }, current: 2 }));
    expect(r).toEqual({ current: 2, answers: {}, marked: { q1: true }, visited: { q1: true }, timeSpent: { q1: 1500 }, enteredAt: 5 });
  });
  it('null answers are dropped, not stored', () => {
    expect(clean(good({ answers: { q1: null } }))?.answers).toEqual({});
  });
});

describe('sanitizeSnapshot: bad data', () => {
  it('rejects data that is not the right shape', () => {
    for (const bad of [null, undefined, 'x', 5, [], {}, good({ current: -1 }), good({ current: 1.5 }), good({ current: 'a' }), good({ answers: [] }),
      good({ answers: { q1: { a: 1 } } }), good({ answers: { q1: [-1] } }), good({ answers: { q1: 'x'.repeat(13) } }), good({ marked: { q1: 'yes' } }),
      good({ timeSpent: { q1: -1 } }), good({ timeSpent: { q1: 'x' } }), good({ enteredAt: -5 }), good({ enteredAt: 'now' })]) {
      expect(clean(bad)).toBeNull();
    }
  });
  it('drops answers that are impossible for the question', () => {
    const r = clean(good({ answers: { q1: [4], q2: [1, 1], q3: 'abc' } }));
    expect(r?.answers).toEqual({});
  });
  it('an MCQ must have exactly one choice and an MSQ at least one', () => {
    expect(clean(good({ answers: { q1: [0, 1] } }))?.answers).toEqual({});
    expect(clean(good({ answers: { q1: [] } }))?.answers).toEqual({});
    expect(clean(good({ answers: { q2: [] } }))?.answers).toEqual({});
    expect(clean(good({ answers: { q2: [1] } }))?.answers).toEqual({ q2: [1] });
  });
  it('NAT text must be something the keypad can produce', () => {
    for (const bad of ['1e5', '0x10', '1,5', '--2', '', '  ', 'NaN', '1.2.3']) expect(clean(good({ answers: { q3: bad } }))?.answers).toEqual({});
    for (const fine of ['5', '-5', '.5', '5.', '0.25', '-0.5']) expect(clean(good({ answers: { q3: fine } }))?.answers).toEqual({ q3: fine });
  });
  it('ignores questions that are not in this test', () => {
    const r = clean(good({ answers: { zzz: [1] }, marked: { zzz: true }, visited: { zzz: true }, timeSpent: { zzz: 5 } }));
    expect(r).toEqual({ current: 1, answers: {}, marked: {}, visited: {}, timeSpent: {}, enteredAt: 5 });
  });
  it('limits time and position', () => {
    const r = clean(good({ timeSpent: { q1: 99_999_999 }, current: 500 }));
    expect(r?.timeSpent.q1).toBe(3_600_000);
    expect(r?.current).toBe(2);
  });
  it('rejects absurdly large payloads', () => {
    const many = Object.fromEntries(Array.from({ length: 600 }, (_, i) => [`k${i}`, true]));
    expect(clean(good({ marked: many }))).toBeNull();
  });
  it('cannot be used to change how objects behave', () => {
    const raw = JSON.parse('{"current":0,"answers":{"__proto__":[1],"constructor":[1]},"marked":{"__proto__":true},"visited":{},"timeSpent":{},"enteredAt":0}');
    const r = clean(raw);
    expect(r?.answers).toEqual({});
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(r?.marked ?? {})).toEqual([]);
  });
});
