import { describe, it, expect } from 'vitest';
import { createInitialState, reducer, type ExamState } from '../components/exam/examState';
import { buildSections, countStatuses, sectionLabel, sectionOf } from '../components/exam/paletteLogic';

// 3 General Aptitude questions followed by 4 subject questions
const paper = [
  { branch: 'GA' }, { branch: 'GA' }, { branch: 'GA' },
  { branch: 'CS' }, { branch: 'CS' }, { branch: 'CS' }, { branch: 'CS' },
];
const ids = paper.map((_, i) => `q${i + 1}`);
const fresh = (): ExamState => createInitialState('a', ids, 0);
const all = paper.map((_, i) => i);

describe('sectionOf and sectionLabel', () => {
  it('GA questions are in the ga section, everything else in subject', () => {
    expect(sectionOf({ branch: 'GA' })).toBe('ga');
    expect(sectionOf({ branch: 'CS' })).toBe('subject');
    expect(sectionOf({ branch: 'DA' })).toBe('subject');
  });
  it('labels', () => {
    expect(sectionLabel('ga', 'Computer Science')).toBe('General Aptitude');
    expect(sectionLabel('subject', 'Computer Science')).toBe('Computer Science');
  });
});

describe('buildSections', () => {
  it('splits a paper into General Aptitude and subject sections', () => {
    expect(buildSections(paper)).toEqual([
      { key: 'ga', indexes: [0, 1, 2] },
      { key: 'subject', indexes: [3, 4, 5, 6] },
    ]);
  });
  it('leaves out a section with no questions', () => {
    expect(buildSections([{ branch: 'CS' }, { branch: 'CS' }])).toEqual([{ key: 'subject', indexes: [0, 1] }]);
  });
  it('handles an empty paper', () => {
    expect(buildSections([])).toEqual([]);
  });
});

describe('countStatuses', () => {
  it('a fresh paper: first question not answered, the rest not visited', () => {
    const c = countStatuses(fresh(), all);
    expect(c.notAnswered).toBe(1);
    expect(c.notVisited).toBe(6);
    expect(c.answered + c.marked + c.answeredMarked).toBe(0);
  });
  it('counts always add up to the number of questions', () => {
    let s = fresh();
    s = reducer(s, { type: 'answer', id: 'q1', value: [1] });
    s = reducer(s, { type: 'goto', index: 1 });
    s = reducer(s, { type: 'mark', id: 'q2', value: true });
    s = reducer(s, { type: 'goto', index: 4 });
    s = reducer(s, { type: 'answer', id: 'q5', value: '12' });
    s = reducer(s, { type: 'mark', id: 'q5', value: true });
    for (const indexes of [all, [0, 1, 2], [3, 4, 5, 6]]) {
      const c = countStatuses(s, indexes);
      const total = c.notVisited + c.notAnswered + c.answered + c.marked + c.answeredMarked;
      expect(total).toBe(indexes.length);
    }
  });
  it('counts one section on its own', () => {
    let s = fresh();
    s = reducer(s, { type: 'answer', id: 'q1', value: [0] }); // GA answered
    s = reducer(s, { type: 'goto', index: 3 });
    s = reducer(s, { type: 'answer', id: 'q4', value: [2] }); // subject answered
    const ga = countStatuses(s, [0, 1, 2]);
    const subject = countStatuses(s, [3, 4, 5, 6]);
    expect(ga.answered).toBe(1);
    expect(ga.notVisited).toBe(2);
    expect(subject.answered).toBe(1);
    expect(subject.notVisited).toBe(3);
  });
  it('reports each of the five statuses', () => {
    let s = fresh();
    s = reducer(s, { type: 'answer', id: 'q1', value: [0] });          // answered
    s = reducer(s, { type: 'goto', index: 1 });                         // q2 notAnswered
    s = reducer(s, { type: 'goto', index: 2 });
    s = reducer(s, { type: 'mark', id: 'q3', value: true });            // marked
    s = reducer(s, { type: 'goto', index: 3 });
    s = reducer(s, { type: 'answer', id: 'q4', value: [1] });
    s = reducer(s, { type: 'mark', id: 'q4', value: true });            // answeredMarked
    const c = countStatuses(s, all);
    expect(c).toEqual({ notVisited: 3, notAnswered: 1, answered: 1, marked: 1, answeredMarked: 1 });
  });
});

describe('Save and next / Mark for review and next (as the buttons use them)', () => {
  const next = (s: ExamState) => Math.min(s.current + 1, s.questionIds.length - 1);
  it('save and next drops the review mark and moves on', () => {
    let s = reducer(fresh(), { type: 'mark', id: 'q1', value: true });
    s = reducer(s, { type: 'answer', id: 'q1', value: [2] });
    s = reducer(s, { type: 'mark', id: 'q1', value: false });
    s = reducer(s, { type: 'goto', index: next(s) });
    expect(s.current).toBe(1);
    expect(s.marked.q1).toBe(false);
    expect(s.answers.q1).toEqual([2]);
  });
  it('on the last question the position stays put', () => {
    let s = reducer(fresh(), { type: 'goto', index: 6 });
    s = reducer(s, { type: 'goto', index: next(s) });
    expect(s.current).toBe(6);
  });
});
