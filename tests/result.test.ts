import { describe, it, expect } from 'vitest';
import { buildResult, type ResultInput } from '../lib/result';
import type { Question } from '../lib/schema';
import type { Answer } from '../lib/scoring';

// A small paper where every number can be checked by hand.
//  id  section  subject topic     type marks level   key        student's answer   result
//  g1  ga       ga      ga-verbal MCQ  1     easy    [0]        [0]                correct   +1
//  g2  ga       ga      ga-quant  MCQ  2     medium  [1]        [0]                wrong     -2/3
//  o1  subject  os      os-mem    MCQ  1     easy    [2]        [0]                wrong     -1/3
//  o2  subject  os      os-mem    MSQ  2     medium  [0,1]      [0,1]              correct   +2
//  o3  subject  os      os-sched  NAT  1     hard    12 to 13   (none)             not attempted
//  d1  subject  db      db-sql    MCQ  1     easy    [0]        [1]                wrong     -1/3
//  d2  subject  db      db-sql    MCQ  2     medium  [3]        [3]                correct   +2
//  d3  subject  db      db-sql    NAT  2     hard    5          '4'                wrong     0
function q(id: string, branch: string, subject: string, topic: string, type: Question['type'], marks: 1 | 2, difficulty: Question['difficulty'], over: Partial<Question>): Question {
  return {
    id, branch, subject, topic, type, marks, difficulty, text: 'Q', explanation: 'E',
    source: { kind: 'AI', basedOn: [] }, status: 'published', ...over,
  } as Question;
}
const OPTS = ['a', 'b', 'c', 'd'];
const questions: Question[] = [
  q('g1', 'GA', 'ga', 'ga-verbal', 'MCQ', 1, 'easy', { options: OPTS, answer: [0] }),
  q('g2', 'GA', 'ga', 'ga-quant', 'MCQ', 2, 'medium', { options: OPTS, answer: [1] }),
  q('o1', 'CS', 'os', 'os-mem', 'MCQ', 1, 'easy', { options: OPTS, answer: [2] }),
  q('o2', 'CS', 'os', 'os-mem', 'MSQ', 2, 'medium', { options: OPTS, answer: [0, 1] }),
  q('o3', 'CS', 'os', 'os-sched', 'NAT', 1, 'hard', { answer: null, nat: { min: 12, max: 13, decimals: 0 } }),
  q('d1', 'CS', 'db', 'db-sql', 'MCQ', 1, 'easy', { options: OPTS, answer: [0] }),
  q('d2', 'CS', 'db', 'db-sql', 'MCQ', 2, 'medium', { options: OPTS, answer: [3] }),
  q('d3', 'CS', 'db', 'db-sql', 'NAT', 2, 'hard', { answer: null, nat: { min: 5, max: 5, decimals: 0 } }),
];
const answers: Record<string, Answer> = { g1: [0], g2: [0], o1: [0], o2: [0, 1], d1: [1], d2: [3], d3: '4' };
const timeSpent: Record<string, number> = { g1: 60_000, g2: 120_000, o1: 30_000, o2: 90_000, d1: 20_000, d2: 100_000, d3: 80_000 }; // o3: none
const input = (over: Partial<ResultInput> = {}): ResultInput => ({ questions, answers, marked: { o1: true, d2: true }, timeSpent, ...over });
const r = buildResult(input());
const group = (list: typeof r.bySubject, key: string) => list.find((g) => g.key === key)!;

describe('totals', () => {
  it('score, maximum and percent', () => {
    expect(r.marks).toBe(3.67); // 11 thirds
    expect(r.maxMarks).toBe(12);
    expect(r.percent).toBe(30.6);
  });
  it('counts', () => {
    expect(r.counts).toEqual({ correct: 3, wrong: 4, unattempted: 1 });
    expect(r.attempted).toBe(7);
    expect(r.accuracy).toBe(3 / 7);
  });
  it('marks lost to negative marking', () => expect(r.negativeMarks).toBe(1.33)); // 2/3 + 1/3 + 1/3
  it('total time is the sum of the question times', () => expect(r.totalTimeMs).toBe(500_000));
});

describe('per question', () => {
  it('keeps paper order and numbers from 1', () => {
    expect(r.perQuestion.map((p) => p.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(r.perQuestion.map((p) => p.id)).toEqual(['g1', 'g2', 'o1', 'o2', 'o3', 'd1', 'd2', 'd3']);
  });
  it('status and marks for each', () => {
    expect(r.perQuestion.map((p) => p.status)).toEqual(['correct', 'wrong', 'wrong', 'correct', 'unattempted', 'wrong', 'correct', 'wrong']);
    expect(r.perQuestion.map((p) => p.scored)).toEqual([1, -0.67, -0.33, 2, 0, -0.33, 2, 0]);
  });
  it('time, marked flag, section and the answer given', () => {
    const o1 = r.perQuestion[2];
    expect(o1.timeMs).toBe(30_000);
    expect(o1.marked).toBe(true);
    expect(o1.section).toBe('subject');
    expect(o1.yourAnswer).toEqual([0]);
    expect(r.perQuestion[4].timeMs).toBe(0);
    expect(r.perQuestion[4].yourAnswer).toBeNull();
    expect(r.perQuestion[0].section).toBe('ga');
    expect(r.perQuestion[3].marked).toBe(false);
  });
});

describe('groups', () => {
  it('by section', () => {
    expect(r.bySection.map((g) => g.key)).toEqual(['ga', 'subject']);
    expect(group(r.bySection, 'ga').marks).toBe(0.33);
    expect(group(r.bySection, 'ga').maxMarks).toBe(3);
    expect(group(r.bySection, 'subject').marks).toBe(3.33);
    expect(group(r.bySection, 'subject').maxMarks).toBe(9);
  });
  it('by subject, in the order they first appear', () => {
    expect(r.bySubject.map((g) => g.key)).toEqual(['ga', 'os', 'db']);
    const os = group(r.bySubject, 'os');
    expect(os.marks).toBe(1.67);
    expect(os.maxMarks).toBe(4);
    expect([os.correct, os.wrong, os.unattempted]).toEqual([1, 1, 1]);
    expect(os.accuracy).toBe(0.5);
    expect(os.attemptRate).toBe(2 / 3);
    const db = group(r.bySubject, 'db');
    expect(db.marks).toBe(1.67);
    expect(db.maxMarks).toBe(5);
    expect(db.accuracy).toBe(1 / 3);
  });
  it('by type, in a fixed order', () => {
    expect(r.byType.map((g) => g.key)).toEqual(['MCQ', 'MSQ', 'NAT']);
    expect(group(r.byType, 'MCQ').accuracy).toBe(2 / 5);
    expect(group(r.byType, 'MSQ').accuracy).toBe(1);
    expect(group(r.byType, 'NAT').accuracy).toBe(0); // one attempted (wrong), one not attempted
    expect(group(r.byType, 'NAT').unattempted).toBe(1);
  });
  it('by difficulty, in a fixed order', () => {
    expect(r.byDifficulty.map((g) => g.key)).toEqual(['easy', 'medium', 'hard']);
    expect(group(r.byDifficulty, 'easy').marks).toBe(0.33);
    expect(group(r.byDifficulty, 'medium').marks).toBe(3.33);
    expect(group(r.byDifficulty, 'hard').marks).toBe(0);
    expect(group(r.byDifficulty, 'hard').accuracy).toBe(0);
  });
  it('time per subject and share of time', () => {
    const os = group(r.bySubject, 'os');
    expect(os.timeMs).toBe(120_000);
    expect(os.timeShare).toBe(120_000 / 500_000);
    expect(os.msPerMark).toBe(120_000 / 4);
    const shares = r.bySubject.reduce((s, g) => s + g.timeShare, 0);
    expect(Math.abs(shares - 1) < 1e-9).toBe(true);
  });
});

describe('weak topics', () => {
  it('lists topics with 2 or more questions, most marks lost first', () => {
    expect(r.weakTopics.map((w) => w.topic)).toEqual(['db-sql', 'os-mem']);
  });
  it('marks lost count negative marks as lost', () => {
    const db = r.weakTopics[0];
    expect(db.maxMarks).toBe(5);
    expect(db.marksLost).toBe(3.33); // 5 available, 5/3 earned
    expect([db.correct, db.wrong, db.unattempted]).toEqual([1, 2, 0]);
    expect(r.weakTopics[1].marksLost).toBe(1.33); // os-mem: 3 available, 5/3 earned
  });
  it('a topic with a single question is not listed', () => {
    expect(r.weakTopics.some((w) => w.topic === 'os-sched' || w.topic === 'ga-verbal')).toBe(false);
  });
  it('a perfect topic is not listed', () => {
    const perfect = buildResult(input({ answers: { ...answers, o1: [2], d1: [0], d3: '5' } }));
    expect(perfect.weakTopics).toEqual([]);
  });
  it('at most five are listed', () => {
    const many: Question[] = [];
    for (let t = 0; t < 8; t++) for (let k = 0; k < 2; k++) many.push(q(`x${t}-${k}`, 'CS', 'os', `os-t${t}`, 'MCQ', 1, 'easy', { options: OPTS, answer: [0] }));
    expect(buildResult({ questions: many, answers: {}, marked: {}, timeSpent: {} }).weakTopics).toHaveLength(5);
  });
});

describe('edge cases', () => {
  it('nothing answered', () => {
    const e = buildResult(input({ answers: {}, marked: {}, timeSpent: {} }));
    expect(e.marks).toBe(0);
    expect(e.accuracy).toBeNull();
    expect(e.counts).toEqual({ correct: 0, wrong: 0, unattempted: 8 });
    expect(e.totalTimeMs).toBe(0);
    expect(e.bySubject.every((g) => g.timeShare === 0 && g.accuracy === null)).toBe(true);
    expect(group(e.bySubject, 'os').msPerMark).toBe(0);
    expect(e.weakTopics.map((w) => w.topic)).toEqual(['db-sql', 'os-mem']); // everything unanswered counts as lost
  });
  it('everything correct', () => {
    const all = buildResult(input({ answers: { g1: [0], g2: [1], o1: [2], o2: [0, 1], o3: '12.5', d1: [0], d2: [3], d3: '5' } }));
    expect(all.marks).toBe(12);
    expect(all.percent).toBe(100);
    expect(all.negativeMarks).toBe(0);
    expect(all.weakTopics).toEqual([]);
  });
  it('a negative score is allowed', () => {
    const bad = buildResult(input({ answers: { g1: [1], g2: [0], o1: [0], d1: [1], d2: [0] } }));
    expect(bad.marks < 0).toBe(true);
    expect(bad.percent < 0).toBe(true);
  });
  it('an empty paper does not crash', () => {
    const none = buildResult({ questions: [], answers: {}, marked: {}, timeSpent: {} });
    expect(none.percent).toBe(0);
    expect(none.perQuestion).toEqual([]);
    expect(none.bySubject).toEqual([]);
  });
});
