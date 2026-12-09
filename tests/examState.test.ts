import { describe, it, expect } from 'vitest';
import { createInitialState, hasAnswer, reducer, statusOf, type ExamState } from '../components/exam/examState';

const ids = ['q1', 'q2', 'q3'];
const fresh = (): ExamState => createInitialState('attempt-1', ids, 1_000_000);

describe('createInitialState', () => {
  it('starts on the first question, which counts as visited', () => {
    const s = fresh();
    expect(s.current).toBe(0);
    expect(s.visited).toEqual({ q1: true });
    expect(s.submitted).toBe(false);
  });
  it('copes with an empty paper', () => {
    expect(createInitialState('a', [], 0).visited).toEqual({});
  });
});

describe('hasAnswer', () => {
  it('treats empty things as no answer', () => {
    for (const empty of [null, undefined, [], '', '   ']) expect(hasAnswer(empty)).toBe(false);
  });
  it('treats real things as an answer', () => {
    for (const real of [[0], [1, 2], '5', '-3.5']) expect(hasAnswer(real)).toBe(true);
  });
});

describe('statusOf: the five palette states', () => {
  it('notVisited', () => expect(statusOf(fresh(), 'q2')).toBe('notVisited'));
  it('notAnswered: visited but no answer', () => expect(statusOf(fresh(), 'q1')).toBe('notAnswered'));
  it('answered', () => {
    const s = reducer(fresh(), { type: 'answer', id: 'q1', value: [2] });
    expect(statusOf(s, 'q1')).toBe('answered');
  });
  it('marked: marked without an answer', () => {
    const s = reducer(fresh(), { type: 'mark', id: 'q2', value: true });
    expect(statusOf(s, 'q2')).toBe('marked');
  });
  it('answeredMarked: marked with an answer', () => {
    let s = reducer(fresh(), { type: 'answer', id: 'q1', value: '5' });
    s = reducer(s, { type: 'mark', id: 'q1', value: true });
    expect(statusOf(s, 'q1')).toBe('answeredMarked');
  });
  it('clearing an answer goes back to notAnswered', () => {
    let s = reducer(fresh(), { type: 'answer', id: 'q1', value: [0] });
    s = reducer(s, { type: 'clear', id: 'q1' });
    expect(statusOf(s, 'q1')).toBe('notAnswered');
  });
  it('unmarking removes the marked state', () => {
    let s = reducer(fresh(), { type: 'mark', id: 'q1', value: true });
    s = reducer(s, { type: 'mark', id: 'q1', value: false });
    expect(statusOf(s, 'q1')).toBe('notAnswered');
  });
});

describe('reducer', () => {
  it('goto moves and marks the target question as visited', () => {
    const s = reducer(fresh(), { type: 'goto', index: 2 });
    expect(s.current).toBe(2);
    expect(statusOf(s, 'q3')).toBe('notAnswered');
    expect(statusOf(s, 'q2')).toBe('notVisited'); // skipped, never opened
  });
  it('goto ignores impossible positions', () => {
    const s = fresh();
    expect(reducer(s, { type: 'goto', index: -1 })).toBe(s);
    expect(reducer(s, { type: 'goto', index: 3 })).toBe(s);
  });
  it('answers are kept when moving away and back', () => {
    let s = reducer(fresh(), { type: 'answer', id: 'q1', value: [1] });
    s = reducer(s, { type: 'goto', index: 1 });
    s = reducer(s, { type: 'goto', index: 0 });
    expect(s.answers.q1).toEqual([1]);
  });
  it('never changes the old state object', () => {
    const before = fresh();
    const snapshot = JSON.stringify(before);
    reducer(before, { type: 'answer', id: 'q1', value: [3] });
    reducer(before, { type: 'goto', index: 1 });
    reducer(before, { type: 'mark', id: 'q1', value: true });
    expect(JSON.stringify(before)).toBe(snapshot);
  });
  it('after submit, answers, clears and marks are ignored', () => {
    let s = reducer(fresh(), { type: 'answer', id: 'q1', value: [1] });
    s = reducer(s, { type: 'submit' });
    expect(s.submitted).toBe(true);
    expect(reducer(s, { type: 'answer', id: 'q1', value: [2] }).answers.q1).toEqual([1]);
    expect(reducer(s, { type: 'clear', id: 'q1' }).answers.q1).toEqual([1]);
    expect(reducer(s, { type: 'mark', id: 'q1', value: true }).marked.q1).toBe(undefined);
  });
  it('restore replaces the whole state', () => {
    const saved = reducer(fresh(), { type: 'answer', id: 'q2', value: '7' });
    const s = reducer(fresh(), { type: 'restore', state: saved });
    expect(s.answers.q2).toBe('7');
  });
});
