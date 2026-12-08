import { describe, it, expect } from 'vitest';
import type { Question } from '../lib/schema';
import { evaluate, scoreInThirds, scorePaper, summarise, toMarks, type Answer } from '../lib/scoring';

// ---------- helpers that build small fake questions ----------
let counter = 0;
function make(over: Partial<Question>): Question {
  counter++;
  return {
    id: `cs-os-${String(counter).padStart(4, '0')}`,
    branch: 'CS',
    subject: 'os',
    topic: 'os-mem',
    type: 'MCQ',
    marks: 1,
    difficulty: 'easy',
    text: 'Fake question for testing',
    explanation: 'Fake explanation',
    source: { kind: 'AI', basedOn: [] },
    status: 'published',
    ...over,
  } as Question;
}
const mcq = (marks: 1 | 2, correct = 0) =>
  make({ type: 'MCQ', marks, options: ['a', 'b', 'c', 'd'], answer: [correct] });
const msq = (marks: 1 | 2, correct: number[]) =>
  make({ type: 'MSQ', marks, options: ['a', 'b', 'c', 'd'], answer: correct });
const nat = (marks: 1 | 2, min: number, max: number) =>
  make({ type: 'NAT', marks, answer: null, nat: { min, max, decimals: 2 } });
const marksOf = (q: Question, a: Answer | undefined) => toMarks(scoreInThirds(q, a));

// ---------- MCQ ----------
describe('MCQ', () => {
  it('1-mark correct gives 1', () => expect(marksOf(mcq(1, 2), [2])).toBe(1));
  it('2-mark correct gives 2', () => expect(marksOf(mcq(2, 1), [1])).toBe(2));
  it('1-mark wrong loses 1/3', () => {
    expect(scoreInThirds(mcq(1, 0), [3])).toBe(-1);
    expect(marksOf(mcq(1, 0), [3])).toBe(-0.33);
  });
  it('2-mark wrong loses 2/3', () => {
    expect(scoreInThirds(mcq(2, 0), [3])).toBe(-2);
    expect(marksOf(mcq(2, 0), [3])).toBe(-0.67);
  });
  it('not answered scores 0 and is unattempted', () => {
    expect(evaluate(mcq(1), null).status).toBe('unattempted');
    expect(evaluate(mcq(1), undefined).status).toBe('unattempted');
    expect(evaluate(mcq(1), []).status).toBe('unattempted');
    expect(scoreInThirds(mcq(1), null)).toBe(0);
  });
  it('three wrong 1-mark answers lose exactly 1 mark', () => {
    const total = [0, 1, 2].map(() => scoreInThirds(mcq(1, 0), [1])).reduce((a, b) => a + b, 0);
    expect(total).toBe(-3);
    expect(toMarks(total)).toBe(-1);
  });
});

// ---------- MSQ ----------
describe('MSQ', () => {
  const q = () => msq(2, [0, 1]);
  it('exact set gives full marks, in any order', () => {
    expect(marksOf(q(), [0, 1])).toBe(2);
    expect(marksOf(q(), [1, 0])).toBe(2);
  });
  it('a subset of the correct set gives 0 (no partial marks)', () => {
    expect(marksOf(q(), [0])).toBe(0);
    expect(evaluate(q(), [0]).status).toBe('wrong');
  });
  it('correct set plus one wrong option gives 0 (no negative marks)', () => {
    expect(marksOf(q(), [0, 1, 2])).toBe(0);
  });
  it('completely wrong gives 0, never negative', () => {
    expect(scoreInThirds(q(), [2, 3])).toBe(0);
  });
  it('empty selection is unattempted', () => {
    expect(evaluate(q(), []).status).toBe('unattempted');
  });
  it('single-answer MSQ works', () => {
    expect(marksOf(msq(1, [2]), [2])).toBe(1);
  });
});

// ---------- NAT ----------
describe('NAT', () => {
  const q = () => nat(2, 12.45, 12.55);
  it('value inside the range is correct', () => {
    expect(marksOf(q(), '12.5')).toBe(2);
    expect(marksOf(q(), ' 12.50 ')).toBe(2);
  });
  it('values on the range boundary are correct', () => {
    expect(marksOf(q(), '12.45')).toBe(2);
    expect(marksOf(q(), '12.55')).toBe(2);
  });
  it('value outside the range gives 0, never negative', () => {
    expect(scoreInThirds(q(), '12.6')).toBe(0);
    expect(scoreInThirds(q(), '-12.5')).toBe(0);
    expect(evaluate(q(), '12.6').status).toBe('wrong');
  });
  it('text and odd formats give 0', () => {
    for (const bad of ['abc', '-', '.', '1e1', '0x10', '12.5.1', '1,2']) {
      expect(scoreInThirds(nat(1, 0, 100), bad)).toBe(0);
    }
  });
  it('empty text is unattempted', () => {
    expect(evaluate(q(), '').status).toBe('unattempted');
    expect(evaluate(q(), '   ').status).toBe('unattempted');
  });
  it('keypad formats are accepted', () => {
    expect(marksOf(nat(1, 0.5, 0.5), '.5')).toBe(1);
    expect(marksOf(nat(1, 5, 5), '5.')).toBe(1);
    expect(marksOf(nat(1, -3, -3), '-3')).toBe(1);
    expect(marksOf(nat(1, 45, 45), '45')).toBe(1);
  });
  it('single exact value works', () => {
    expect(marksOf(nat(1, 45, 45), '45.0')).toBe(1);
    expect(marksOf(nat(1, 45, 45), '44.99')).toBe(0);
  });
});

// ---------- whole paper ----------
function fullPaper(): Question[] {
  const paper: Question[] = [];
  const add = (branch: 'GA' | 'CS', subject: string, one: number, two: number) => {
    for (let i = 0; i < one; i++) paper.push(make({ branch, subject, type: 'MCQ', marks: 1, options: ['a', 'b', 'c', 'd'], answer: [0] }));
    for (let i = 0; i < two; i++) paper.push(make({ branch, subject, type: 'MCQ', marks: 2, options: ['a', 'b', 'c', 'd'], answer: [0] }));
  };
  add('GA', 'ga', 5, 5);
  add('CS', 'os', 10, 15);
  add('CS', 'db', 15, 15);
  return paper;
}

describe('whole paper', () => {
  const paper = fullPaper();
  const answersAll = (value: Answer) => Object.fromEntries(paper.map((q) => [q.id, value]));

  it('has 65 questions and 100 marks', () => {
    expect(paper).toHaveLength(65);
    expect(scorePaper(paper, {}).maxMarks).toBe(100);
  });
  it('all correct gives exactly 100', () => {
    const s = scorePaper(paper, answersAll([0]));
    expect(s.marks).toBe(100);
    expect(s.counts.correct).toBe(65);
    expect(s.negativeMarks).toBe(0);
  });
  it('all wrong MCQs gives -33.33 and the same amount is reported as negative marks', () => {
    const s = scorePaper(paper, answersAll([1]));
    expect(s.thirds).toBe(-100);
    expect(s.marks).toBe(-33.33);
    expect(s.negativeMarks).toBe(33.33);
    expect(s.counts.wrong).toBe(65);
  });
  it('nothing answered gives 0', () => {
    const s = scorePaper(paper, {});
    expect(s.marks).toBe(0);
    expect(s.counts.unattempted).toBe(65);
  });
  it('mixed answers are summed in thirds without drift', () => {
    const answers: Record<string, Answer> = {};
    paper.slice(0, 10).forEach((q) => (answers[q.id] = [0])); // GA: all correct = 15 marks
    paper.slice(10, 13).forEach((q) => (answers[q.id] = [1])); // three wrong 1-mark = -1
    const s = scorePaper(paper, answers);
    expect(s.marks).toBe(14);
  });
});

describe('summarise', () => {
  it('groups by section, subject and type', () => {
    const q1 = make({ branch: 'GA', subject: 'ga', type: 'MCQ', marks: 1, options: ['a', 'b', 'c', 'd'], answer: [0] });
    const q2 = make({ type: 'MCQ', marks: 2, options: ['a', 'b', 'c', 'd'], answer: [0] });
    const q3 = msq(2, [0, 1]);
    const q4 = nat(1, 5, 5);
    const score = scorePaper([q1, q2, q3, q4], {
      [q1.id]: [0],   // correct, +1
      [q2.id]: [3],   // wrong, -2/3
      [q3.id]: [0, 1], // correct, +2
    });                // q4 unattempted
    const s = summarise(score);
    expect(s.bySection.ga.marks).toBe(1);
    expect(s.bySection.subject.maxMarks).toBe(5);
    expect(s.bySection.subject.marks).toBe(1.33);
    expect(s.bySubject.os.questions).toBe(3);
    expect(s.bySubject.os.correct).toBe(1);
    expect(s.bySubject.os.wrong).toBe(1);
    expect(s.bySubject.os.unattempted).toBe(1);
    expect(s.bySubject.os.accuracy).toBe(0.5);
    expect(s.byType.NAT.accuracy).toBeNull();
    expect(s.byType.MSQ.marks).toBe(2);
  });
});
