import { describe, it, expect } from 'vitest';
import { createInitialState, reducer, type ExamState } from '../components/exam/examState';
import { parseSaved } from '../components/exam/persist';

const ids = ['q1', 'q2', 'q3'];
const T0 = 1_000_000;
const END = T0 + 3 * 60 * 60 * 1000;
const started = (): ExamState => reducer(createInitialState('a1', ids, END), { type: 'enter', now: T0 });

describe('starting the stopwatch', () => {
  it('a new attempt has no time recorded', () => {
    const s = createInitialState('a1', ids, END);
    expect(s.timeSpent).toEqual({});
    expect(s.enteredAt).toBe(0);
  });
  it('enter starts the clock once', () => {
    const s = started();
    expect(s.enteredAt).toBe(T0);
    expect(reducer(s, { type: 'enter', now: T0 + 5000 }).enteredAt).toBe(T0);
  });
});

describe('time per question', () => {
  it('moving on adds the elapsed time to the question you left', () => {
    let s = started();
    s = reducer(s, { type: 'goto', index: 1, now: T0 + 30_000 });
    expect(s.timeSpent).toEqual({ q1: 30_000 });
    expect(s.enteredAt).toBe(T0 + 30_000);
  });
  it('time adds up across several visits', () => {
    let s = started();
    s = reducer(s, { type: 'goto', index: 1, now: T0 + 10_000 }); // q1: 10 s
    s = reducer(s, { type: 'goto', index: 0, now: T0 + 25_000 }); // q2: 15 s
    s = reducer(s, { type: 'goto', index: 2, now: T0 + 65_000 }); // q1: +40 s
    expect(s.timeSpent).toEqual({ q1: 50_000, q2: 15_000 });
  });
  it('the times add up to the total time elapsed', () => {
    let s = started();
    s = reducer(s, { type: 'goto', index: 1, now: T0 + 7_000 });
    s = reducer(s, { type: 'goto', index: 2, now: T0 + 19_000 });
    s = reducer(s, { type: 'submit', now: T0 + 40_000 });
    const sum = Object.values(s.timeSpent).reduce((a, b) => a + b, 0);
    expect(sum).toBe(40_000);
  });
  it('clicking the question you are already on restarts the stopwatch without losing time', () => {
    let s = started();
    s = reducer(s, { type: 'goto', index: 0, now: T0 + 4_000 });
    s = reducer(s, { type: 'goto', index: 1, now: T0 + 9_000 });
    expect(s.timeSpent).toEqual({ q1: 9_000 });
  });
  it('submitting counts the last question', () => {
    let s = started();
    s = reducer(s, { type: 'submit', now: T0 + 12_000 });
    expect(s.timeSpent).toEqual({ q1: 12_000 });
    expect(s.submitted).toBe(true);
  });
  it('time after the exam end is not counted', () => {
    const s = reducer(started(), { type: 'submit', now: END + 600_000 });
    expect(s.timeSpent.q1).toBe(END - T0);
  });
  it('nothing is counted after submitting', () => {
    let s = reducer(started(), { type: 'submit', now: T0 + 5_000 });
    s = reducer(s, { type: 'goto', index: 1, now: T0 + 99_000 });
    expect(s.timeSpent).toEqual({ q1: 5_000 });
  });
  it('actions without a time do not touch the timing (older callers keep working)', () => {
    let s = started();
    s = reducer(s, { type: 'goto', index: 1 });
    expect(s.timeSpent).toEqual({});
    expect(s.enteredAt).toBe(T0);
  });
  it('a clock that goes backwards never gives negative time', () => {
    const s = reducer(started(), { type: 'goto', index: 1, now: T0 - 5000 });
    expect(s.timeSpent.q1).toBe(0);
  });
});

describe('saved attempts and timing', () => {
  it('timing survives saving and restoring', () => {
    let s = started();
    s = reducer(s, { type: 'goto', index: 1, now: T0 + 8_000 });
    const back = parseSaved(JSON.stringify(s), 'a1', ids);
    expect(back?.timeSpent).toEqual({ q1: 8_000 });
    expect(back?.enteredAt).toBe(T0 + 8_000);
  });
  it('a test saved before timing existed gets empty timing', () => {
    const old = { ...createInitialState('a1', ids, END) } as Record<string, unknown>;
    delete old.timeSpent;
    delete old.enteredAt;
    const back = parseSaved(JSON.stringify(old), 'a1', ids);
    expect(back?.timeSpent).toEqual({});
    expect(back?.enteredAt).toBe(0);
  });
  it('damaged timing data is rejected', () => {
    const base = createInitialState('a1', ids, END);
    expect(parseSaved(JSON.stringify({ ...base, timeSpent: { q1: -5 } }), 'a1', ids)).toBeNull();
    expect(parseSaved(JSON.stringify({ ...base, timeSpent: { q1: 'x' } }), 'a1', ids)).toBeNull();
    expect(parseSaved(JSON.stringify({ ...base, timeSpent: [] }), 'a1', ids)).toBeNull();
    expect(parseSaved(JSON.stringify({ ...base, enteredAt: 'now' }), 'a1', ids)).toBeNull();
    expect(parseSaved(JSON.stringify({ ...base, enteredAt: -1 }), 'a1', ids)).toBeNull();
  });
});
