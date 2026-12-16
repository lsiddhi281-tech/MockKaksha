import { describe, it, expect } from 'vitest';
import { createInitialState, reducer } from '../components/exam/examState';
import { buildSections } from '../components/exam/paletteLogic';
import { submitSummary } from '../components/exam/summary';

const paper = [{ branch: 'GA' }, { branch: 'GA' }, { branch: 'CS' }, { branch: 'CS' }, { branch: 'CS' }];
const ids = paper.map((_, i) => `q${i + 1}`);
const sections = buildSections(paper);

describe('submitSummary', () => {
  it('a fresh paper: one question seen, the rest not visited', () => {
    const { rows, total } = submitSummary(createInitialState('a', ids, 0), sections);
    expect(rows[0]).toEqual({ key: 'ga', questions: 2, answered: 0, notAnswered: 1, marked: 0, notVisited: 1 });
    expect(rows[1]).toEqual({ key: 'subject', questions: 3, answered: 0, notAnswered: 0, marked: 0, notVisited: 3 });
    expect(total.questions).toBe(5);
  });
  it('answered and marked counts as answered', () => {
    let s = createInitialState('a', ids, 0);
    s = reducer(s, { type: 'answer', id: 'q1', value: [0] });
    s = reducer(s, { type: 'mark', id: 'q1', value: true }); // answeredMarked
    s = reducer(s, { type: 'goto', index: 1 });
    s = reducer(s, { type: 'mark', id: 'q2', value: true }); // marked, no answer
    const { rows } = submitSummary(s, sections);
    expect(rows[0].answered).toBe(1);
    expect(rows[0].marked).toBe(1);
    expect(rows[0].notAnswered).toBe(0);
  });
  it('every row and the total always add up', () => {
    let s = createInitialState('a', ids, 0);
    s = reducer(s, { type: 'answer', id: 'q1', value: [1] });
    s = reducer(s, { type: 'goto', index: 3 });
    s = reducer(s, { type: 'answer', id: 'q4', value: '12' });
    s = reducer(s, { type: 'mark', id: 'q4', value: true });
    const { rows, total } = submitSummary(s, sections);
    for (const r of [...rows, total]) {
      expect(r.answered + r.notAnswered + r.marked + r.notVisited).toBe(r.questions);
    }
    expect(total.questions).toBe(5);
  });
});
