import { describe, it, expect } from 'vitest';
import { createInitialState, reducer } from '../components/exam/examState';
import { parseSaved, storageKey } from '../components/exam/persist';

const ids = ['q1', 'q2', 'q3'];
const state = () => {
  let s = createInitialState('a1', ids, 5_000);
  s = reducer(s, { type: 'answer', id: 'q1', value: [2] });
  s = reducer(s, { type: 'goto', index: 1 });
  s = reducer(s, { type: 'answer', id: 'q2', value: '12.5' });
  s = reducer(s, { type: 'mark', id: 'q2', value: true });
  return s;
};
const raw = (over: Record<string, unknown> = {}) => JSON.stringify({ ...state(), ...over });

describe('storageKey', () => {
  it('includes the attempt id', () => expect(storageKey('abc')).toBe('mockkaksha:attempt:abc'));
});

describe('parseSaved: good data', () => {
  it('round-trips a state exactly', () => {
    expect(parseSaved(JSON.stringify(state()), 'a1', ids)).toEqual(state());
  });
  it('keeps the original end time, so remaining time survives a refresh', () => {
    expect(parseSaved(raw(), 'a1', ids)?.endsAt).toBe(5_000);
  });
  it('accepts a submitted attempt', () => {
    expect(parseSaved(raw({ submitted: true }), 'a1', ids)?.submitted).toBe(true);
  });
});

describe('parseSaved: bad data gives null, never an error', () => {
  it('nothing saved', () => expect(parseSaved(null, 'a1', ids)).toBeNull());
  it('empty text', () => expect(parseSaved('', 'a1', ids)).toBeNull());
  it('damaged JSON', () => expect(parseSaved('{oops', 'a1', ids)).toBeNull());
  it('not an object', () => {
    expect(parseSaved('[1,2]', 'a1', ids)).toBeNull();
    expect(parseSaved('42', 'a1', ids)).toBeNull();
  });
  it('a different attempt', () => expect(parseSaved(raw(), 'other', ids)).toBeNull());
  it('a different paper', () => {
    expect(parseSaved(raw(), 'a1', ['q1', 'q2', 'q9'])).toBeNull();
    expect(parseSaved(raw(), 'a1', ['q1', 'q2'])).toBeNull();
  });
  it('current position out of range', () => {
    expect(parseSaved(raw({ current: 3 }), 'a1', ids)).toBeNull();
    expect(parseSaved(raw({ current: -1 }), 'a1', ids)).toBeNull();
    expect(parseSaved(raw({ current: 1.5 }), 'a1', ids)).toBeNull();
  });
  it('a bad answer value', () => {
    expect(parseSaved(raw({ answers: { q1: { x: 1 } } }), 'a1', ids)).toBeNull();
    expect(parseSaved(raw({ answers: { q1: [1.5] } }), 'a1', ids)).toBeNull();
  });
  it('bad flags and times', () => {
    expect(parseSaved(raw({ visited: { q1: 'yes' } }), 'a1', ids)).toBeNull();
    expect(parseSaved(raw({ marked: { q1: 1 } }), 'a1', ids)).toBeNull();
    expect(parseSaved(raw({ endsAt: '5000' }), 'a1', ids)).toBeNull();
    expect(parseSaved(raw({ submitted: 'no' }), 'a1', ids)).toBeNull();
  });
});
