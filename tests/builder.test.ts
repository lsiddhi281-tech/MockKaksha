import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { BlueprintSchema, type Blueprint } from '../lib/blueprint';
import { buildByLevel, buildMock, buildPractice, describePaper, durationMinutes, filterPool } from '../lib/builder';
import type { Question } from '../lib/schema';

// ---------- fake question bank ----------
const blueprint = (id: string): Blueprint =>
  BlueprintSchema.parse(JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'blueprints', `${id}.json`), 'utf8')));
const csBp = blueprint('cs-full');
const daBp = blueprint('da-full');

const TYPES: Question['type'][] = [...Array(12).fill('MCQ'), ...Array(3).fill('MSQ'), ...Array(5).fill('NAT')]; // 60/15/25
const DIFFS: Question['difficulty'][] = ['easy', 'easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'hard']; // 40/40/20

let counter = 0;
function fake(branch: string, subject: string, marks: 1 | 2, i: number): Question {
  counter++;
  const type = TYPES[i % 20];
  return {
    id: `${branch.toLowerCase()}-${subject}-${String(counter).padStart(5, '0')}`,
    branch,
    subject,
    topic: `${subject}-t${i % 4}`,
    type,
    marks,
    difficulty: DIFFS[(i * 3) % 10],
    text: 'Fake question',
    options: type === 'NAT' ? undefined : ['a', 'b', 'c', 'd'],
    answer: type === 'NAT' ? null : type === 'MSQ' ? [0, 1] : [0],
    nat: type === 'NAT' ? { min: 1, max: 1, decimals: 0 } : undefined,
    explanation: 'Fake explanation',
    source: { kind: 'AI', basedOn: [] },
    status: 'published',
  } as Question;
}

// 40 questions for every subject and mark value, plus General Aptitude
function makePool(bp: Blueprint, perBucket = 40): Question[] {
  const pool: Question[] = [];
  const subjects: [string, string][] = [['GA', 'ga'], ...bp.subjects.map((s): [string, string] => [bp.branch, s.subject])];
  for (const [branch, subject] of subjects) {
    for (const marks of [1, 2] as const) for (let i = 0; i < perBucket; i++) pool.push(fake(branch, subject, marks, i));
  }
  return pool;
}

const csPool = makePool(csBp);
const byId = new Map(csPool.map((q) => [q.id, q]));
const papers = (ids: string[]) => ids.map((id) => byId.get(id)!);

// ---------- full mock ----------
describe('buildMock: a full CS paper', () => {
  const r = buildMock(csBp, csPool, 123);
  const paper = papers(r.questionIds);

  it('has 65 questions and 100 marks and no warnings', () => {
    expect(r.questionIds).toHaveLength(65);
    expect(r.summary.questions).toBe(65);
    expect(r.summary.marks).toBe(100);
    expect(r.warnings).toEqual([]);
  });
  it('has 10 General Aptitude and 55 subject questions', () => {
    expect(paper.filter((q) => q.branch === 'GA')).toHaveLength(10);
    expect(paper.filter((q) => q.branch === 'CS')).toHaveLength(55);
  });
  it('has 30 one-mark and 35 two-mark questions', () => {
    expect(r.summary.byMarks).toEqual({ oneMark: 30, twoMark: 35 });
  });
  it('is arranged like a real paper', () => {
    const shape = paper.map((q) => `${q.branch === 'GA' ? 'ga' : 'cs'}${q.marks}`);
    expect(shape.slice(0, 5).every((s) => s === 'ga1')).toBe(true);
    expect(shape.slice(5, 10).every((s) => s === 'ga2')).toBe(true);
    expect(shape.slice(10, 35).every((s) => s === 'cs1')).toBe(true);
    expect(shape.slice(35).every((s) => s === 'cs2')).toBe(true);
  });
  it('gives each subject exactly the blueprint count', () => {
    for (const s of csBp.subjects) expect(r.summary.bySubject[s.subject]).toBe(s.oneMark + s.twoMark);
    expect(r.summary.bySubject.ga).toBe(10);
  });
  it('never repeats a question', () => {
    expect(new Set(r.questionIds).size).toBe(65);
  });
  it('only uses real, published questions', () => {
    expect(paper.every((q) => q !== undefined && q.status === 'published')).toBe(true);
  });
  it('mixes subjects in the subject part (not grouped)', () => {
    const subjects = paper.slice(10, 35).map((q) => q.subject);
    let changes = 0;
    for (let i = 1; i < subjects.length; i++) if (subjects[i] !== subjects[i - 1]) changes++;
    expect(changes).toBeGreaterThan(10);
  });
});

describe('buildMock: seeds', () => {
  it('the same seed gives the same paper', () => {
    expect(buildMock(csBp, csPool, 7).questionIds).toEqual(buildMock(csBp, csPool, 7).questionIds);
  });
  it('a different seed gives a different paper', () => {
    expect(buildMock(csBp, csPool, 7).questionIds).not.toEqual(buildMock(csBp, csPool, 8).questionIds);
  });
  it('the seed is reported back', () => expect(buildMock(csBp, csPool, 99).seed).toBe(99));
});

describe('buildMock: the study arrangement', () => {
  it('groups by subject in blueprint order', () => {
    const r = buildMock(csBp, csPool, 5, { arrangement: 'bySubject' });
    const order: string[] = [];
    for (const q of papers(r.questionIds)) if (order[order.length - 1] !== q.subject) order.push(q.subject);
    expect(order).toEqual(['ga', ...csBp.subjects.map((s) => s.subject)]);
    expect(r.questionIds).toHaveLength(65);
  });
});

describe('buildMock: unseen questions first', () => {
  it('avoids questions the student has seen when there are enough new ones', () => {
    const seen = new Set(csPool.filter((_, i) => i % 2 === 0).map((q) => q.id));
    for (let seed = 1; seed <= 10; seed++) {
      expect(buildMock(csBp, csPool, seed, { seen }).questionIds.some((id) => seen.has(id))).toBe(false);
    }
  });
  it('still builds a full paper when every question has been seen', () => {
    const seen = new Set(csPool.map((q) => q.id));
    const r = buildMock(csBp, csPool, 3, { seen });
    expect(r.questionIds).toHaveLength(65);
    expect(r.warnings).toEqual([]);
  });
});

describe('buildMock: thin or messy question banks', () => {
  it('reports a shortage instead of crashing', () => {
    const thin = csPool.filter((q) => !(q.subject === 'os' && q.marks === 2)).concat(csPool.filter((q) => q.subject === 'os' && q.marks === 2).slice(0, 1));
    const r = buildMock(csBp, thin, 1);
    expect(r.warnings).toEqual(['os, 2-mark: needed 3, found 1']);
    expect(r.questionIds).toHaveLength(63);
  });
  it('ignores drafts', () => {
    const pool = csPool.map((q) => (q.subject === 'cn' ? { ...q, status: 'draft' as const } : q));
    const r = buildMock(csBp, pool, 1);
    expect(r.warnings).toHaveLength(2); // cn 1-mark and cn 2-mark
    expect(papers(r.questionIds).some((q) => q.subject === 'cn')).toBe(false);
  });
  it('never uses another branch’s questions', () => {
    const intruders = Array.from({ length: 10 }, (_, i) => fake('DA', 'os', 1, i));
    const pool = [...csPool, ...intruders];
    const ids = new Set(intruders.map((q) => q.id));
    for (let seed = 1; seed <= 20; seed++) {
      expect(buildMock(csBp, pool, seed).questionIds.some((id) => ids.has(id))).toBe(false);
    }
  });
  it('an empty bank gives an empty paper with warnings', () => {
    const r = buildMock(csBp, [], 1);
    expect(r.questionIds).toEqual([]);
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});

describe('buildMock: the type and difficulty mixes on average', () => {
  it('are close to the blueprint over many papers', () => {
    const runs = 100;
    const total = { MSQ: 0, NAT: 0, MCQ: 0, easy: 0, hard: 0 };
    for (let seed = 1; seed <= runs; seed++) {
      const s = buildMock(csBp, csPool, seed).summary;
      total.MSQ += s.byType.MSQ;
      total.NAT += s.byType.NAT;
      total.MCQ += s.byType.MCQ;
      total.easy += s.byDifficulty.easy;
      total.hard += s.byDifficulty.hard;
    }
    const avg = (k: keyof typeof total) => total[k] / runs;
    expect(Math.abs(avg('MSQ') - 9.75) < 2.5).toBe(true); // 15% of 65
    expect(Math.abs(avg('NAT') - 16.25) < 3).toBe(true); // 25% of 65
    expect(Math.abs(avg('MCQ') - 39) < 4).toBe(true); // 60% of 65
    expect(Math.abs(avg('easy') - 26) < 3.5).toBe(true); // 40% of 65
    expect(Math.abs(avg('hard') - 13) < 3).toBe(true); // 20% of 65
  });
});

describe('buildMock: a DA paper', () => {
  it('has 65 questions and 100 marks', () => {
    const pool = [...makePool(daBp), ...csPool];
    const r = buildMock(daBp, pool, 11);
    expect(r.summary.questions).toBe(65);
    expect(r.summary.marks).toBe(100);
    expect(r.warnings).toEqual([]);
    expect(r.summary.bySubject.ml).toBe(14);
  });
});

// ---------- practice tests ----------
describe('buildPractice', () => {
  const base = { branch: 'CS' as const, count: 10 };
  const get = (f: Parameters<typeof buildPractice>[0], seed = 1) => buildPractice(f, csPool, seed);

  it('a subject-wise test only has that subject', () => {
    const r = get({ ...base, subjects: ['os'] });
    expect(r.questionIds).toHaveLength(10);
    expect(papers(r.questionIds).every((q) => q.subject === 'os')).toBe(true);
  });
  it('a topic-wise test only has that topic', () => {
    const r = get({ ...base, topics: ['os-t0'] });
    expect(papers(r.questionIds).every((q) => q.topic === 'os-t0')).toBe(true);
  });
  it('filters by difficulty and by type', () => {
    expect(papers(get({ ...base, difficulty: 'hard' }).questionIds).every((q) => q.difficulty === 'hard')).toBe(true);
    expect(papers(get({ ...base, types: ['NAT'] }).questionIds).every((q) => q.type === 'NAT')).toBe(true);
    expect(papers(get({ ...base, types: ['MCQ', 'MSQ'] }).questionIds).every((q) => q.type !== 'NAT')).toBe(true);
  });
  it('any difficulty means no filter', () => {
    const levels = new Set(papers(get({ ...base, difficulty: 'any', count: 40 }).questionIds).map((q) => q.difficulty));
    expect(levels.size).toBe(3);
  });
  it('asking for more than exists gives everything and a warning', () => {
    const r = get({ ...base, subjects: ['os'], difficulty: 'hard', count: 500 });
    expect(r.questionIds).toHaveLength(16); // 80 os questions, 20% hard
    expect(r.warnings).toHaveLength(1);
  });
  it('spreads across subjects', () => {
    const r = get({ ...base, subjects: ['os', 'db', 'cn'], count: 9 });
    expect(r.summary.bySubject).toEqual({ os: 3, db: 3, cn: 3 });
  });
  it('prefers unseen questions', () => {
    const os = csPool.filter((q) => q.subject === 'os');
    const seen = new Set(os.filter((_, i) => i % 2 === 0).map((q) => q.id));
    const r = buildPractice({ ...base, subjects: ['os'], count: 20 }, csPool, 4, seen);
    expect(r.questionIds.some((id) => seen.has(id))).toBe(false);
  });
  it('is repeatable for one seed', () => {
    expect(get({ ...base }, 9).questionIds).toEqual(get({ ...base }, 9).questionIds);
    expect(get({ ...base }, 9).questionIds).not.toEqual(get({ ...base }, 10).questionIds);
  });
  it('General Aptitude is only included when asked for', () => {
    expect(papers(get({ ...base, count: 60 }).questionIds).some((q) => q.branch === 'GA')).toBe(false);
    const ga = get({ ...base, subjects: ['ga'] });
    expect(ga.questionIds).toHaveLength(10);
    expect(papers(ga.questionIds).every((q) => q.branch === 'GA')).toBe(true);
  });
  it('a count of zero or less gives an empty test', () => {
    expect(get({ ...base, count: 0 }).questionIds).toEqual([]);
    expect(get({ ...base, count: -3 }).questionIds).toEqual([]);
  });
});

describe('filterPool', () => {
  it('counts what is available and skips drafts', () => {
    expect(filterPool(csPool, { branch: 'CS', subjects: ['cn'] })).toHaveLength(80);
    const drafts = csPool.map((q) => (q.subject === 'cn' ? { ...q, status: 'draft' as const } : q));
    expect(filterPool(drafts, { branch: 'CS', subjects: ['cn'] })).toHaveLength(0);
  });
  it('no subject filter means every subject of the branch, without General Aptitude', () => {
    expect(filterPool(csPool, { branch: 'CS' })).toHaveLength(csPool.length - 80);
  });
});

// ---------- combined test by level ----------
describe('buildByLevel', () => {
  it('only has questions of the chosen level', () => {
    const r = buildByLevel(csBp, 'hard', 20, csPool, 1);
    expect(r.questionIds).toHaveLength(20);
    expect(papers(r.questionIds).every((q) => q.difficulty === 'hard')).toBe(true);
    expect(r.warnings).toEqual([]);
  });
  it('shares the count in proportion to subject marks', () => {
    const r = buildByLevel(csBp, 'medium', 85, csPool, 1);
    // 85 questions for 85 marks: every subject gets about its marks
    expect(r.summary.bySubject.em).toBe(13);
    expect(r.summary.bySubject.os).toBe(8);
    expect(r.summary.bySubject.ga).toBe(undefined); // subjects only
  });
  it('fills a gap from other subjects', () => {
    const noEm = csPool.filter((q) => !(q.subject === 'em' && q.difficulty === 'hard'));
    const r = buildByLevel(csBp, 'hard', 30, noEm, 2);
    expect(r.questionIds).toHaveLength(30);
    expect(r.summary.bySubject.em).toBe(undefined);
    expect(r.warnings).toEqual([]);
  });
  it('reports when the level runs out', () => {
    const onlyOs = csPool.filter((q) => q.difficulty !== 'hard' || q.subject === 'os');
    const r = buildByLevel(csBp, 'hard', 20, onlyOs, 3);
    expect(r.questionIds).toHaveLength(16);
    expect(r.warnings).toHaveLength(1);
  });
  it('is repeatable for one seed', () => {
    expect(buildByLevel(csBp, 'easy', 20, csPool, 5).questionIds).toEqual(buildByLevel(csBp, 'easy', 20, csPool, 5).questionIds);
  });
});

// ---------- helpers ----------
describe('durationMinutes', () => {
  const marks = (n: number) => Array.from({ length: n }, () => ({ marks: 1 as const }));
  it('is 1.8 minutes per mark, rounded up', () => {
    expect(durationMinutes([])).toBe(0);
    expect(durationMinutes(marks(1))).toBe(2);
    expect(durationMinutes(marks(5))).toBe(9);
    expect(durationMinutes(marks(10))).toBe(18);
    expect(durationMinutes(marks(100))).toBe(180);
  });
  it('a full paper gets exactly 180 minutes', () => {
    expect(durationMinutes(papers(buildMock(csBp, csPool, 1).questionIds))).toBe(180);
  });
});

describe('describePaper', () => {
  it('counts types, levels, marks and subjects', () => {
    const s = describePaper(csPool.slice(0, 20));
    expect(s.questions).toBe(20);
    expect(s.byType.MCQ + s.byType.MSQ + s.byType.NAT).toBe(20);
    expect(s.byMarks.oneMark).toBe(20);
    expect(s.marks).toBe(20);
  });
});
