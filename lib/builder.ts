import type { Blueprint } from './blueprint';
import { apportion, mulberry32, shuffle } from './rng';
import type { Question } from './schema';

// The builder only needs these fields, so pages can send a slim list to the browser (no answers).
export type PoolQuestion = Pick<Question, 'id' | 'branch' | 'subject' | 'topic' | 'type' | 'marks' | 'difficulty' | 'status'>;

export const toPoolQuestion = (q: Question): PoolQuestion => ({
  id: q.id, branch: q.branch, subject: q.subject, topic: q.topic, type: q.type, marks: q.marks, difficulty: q.difficulty, status: q.status,
});

type QType = Question['type'];
type Difficulty = Question['difficulty'];

// ---------- results ----------

export interface PaperSummary {
  questions: number;
  marks: number;
  byType: Record<QType, number>;
  byDifficulty: Record<Difficulty, number>;
  byMarks: { oneMark: number; twoMark: number };
  bySubject: Record<string, number>;
}

export interface BuildResult {
  questionIds: string[]; // in the order the student will see them
  warnings: string[]; // for example, a subject that did not have enough questions
  seed: number;
  summary: PaperSummary;
}

export function describePaper(questions: PoolQuestion[]): PaperSummary {
  const s: PaperSummary = {
    questions: questions.length,
    marks: 0,
    byType: { MCQ: 0, MSQ: 0, NAT: 0 },
    byDifficulty: { easy: 0, medium: 0, hard: 0 },
    byMarks: { oneMark: 0, twoMark: 0 },
    bySubject: {},
  };
  for (const q of questions) {
    s.marks += q.marks;
    s.byType[q.type]++;
    s.byDifficulty[q.difficulty]++;
    if (q.marks === 1) s.byMarks.oneMark++;
    else s.byMarks.twoMark++;
    s.bySubject[q.subject] = (s.bySubject[q.subject] ?? 0) + 1;
  }
  return s;
}

const finish = (chosen: PoolQuestion[], warnings: string[], seed: number): BuildResult => ({
  questionIds: chosen.map((q) => q.id),
  warnings,
  seed,
  summary: describePaper(chosen),
});

// Practice tests run for about 1.8 minutes per mark, which gives 180 minutes for 100 marks.
export const durationMinutes = (questions: Pick<PoolQuestion, 'marks'>[]): number =>
  Math.ceil((questions.reduce((s, q) => s + q.marks, 0) * 9) / 5);

const isPublished = (q: PoolQuestion) => q.status === 'published';

// Takes turns from several lists: first of each, then second of each, and so on.
function interleave<T>(groups: T[][]): T[] {
  const out: T[] = [];
  const longest = Math.max(0, ...groups.map((g) => g.length));
  for (let i = 0; i < longest; i++) for (const g of groups) if (i < g.length) out.push(g[i]);
  return out;
}

// Unseen questions first (shuffled), then ones the student has seen before (shuffled).
const freshFirst = (qs: PoolQuestion[], seen: ReadonlySet<string>, rng: () => number): PoolQuestion[] => [
  ...shuffle(qs.filter((q) => !seen.has(q.id)), rng),
  ...shuffle(qs.filter((q) => seen.has(q.id)), rng),
];

// ---------- one bucket: one subject and one mark value ----------

function pickBucket(
  candidates: PoolQuestion[],
  count: number,
  typeMix: Record<QType, number>,
  difficultyMix: Record<Difficulty, number>,
  rng: () => number,
  seen: ReadonlySet<string>,
): PoolQuestion[] {
  if (count <= 0) return [];
  const fresh = shuffle(candidates.filter((q) => !seen.has(q.id)), rng);
  const stale = shuffle(candidates.filter((q) => seen.has(q.id)), rng);
  const typeQuota = apportion(count, typeMix, rng);
  const diffQuota = apportion(count, difficultyMix, rng);

  const picked: PoolQuestion[] = [];
  const chosen = new Set<string>();
  const usedType: Record<string, number> = {};
  const usedDiff: Record<string, number> = {};
  const typeOk = (q: PoolQuestion) => (usedType[q.type] ?? 0) < (typeQuota[q.type] ?? 0);
  const diffOk = (q: PoolQuestion) => (usedDiff[q.difficulty] ?? 0) < (diffQuota[q.difficulty] ?? 0);

  // Unseen questions are tried first. For each group, the rules loosen step by step:
  // keep both mixes, then keep only the type mix, then accept anything.
  const rules = [(q: PoolQuestion) => typeOk(q) && diffOk(q), typeOk, () => true];
  for (const group of [fresh, stale]) {
    for (const rule of rules) {
      for (const q of group) {
        if (picked.length >= count) return picked;
        if (chosen.has(q.id) || !rule(q)) continue;
        chosen.add(q.id);
        picked.push(q);
        usedType[q.type] = (usedType[q.type] ?? 0) + 1;
        usedDiff[q.difficulty] = (usedDiff[q.difficulty] ?? 0) + 1;
      }
    }
  }
  return picked;
}

// ---------- full mock ----------

export interface MockOptions {
  // 'exam': like a real paper, all 1-mark questions then all 2-mark ones, subjects mixed.
  // 'bySubject': grouped by subject in blueprint order, handy for studying.
  arrangement?: 'exam' | 'bySubject';
  seen?: ReadonlySet<string>; // ids this student has already met
}

export function buildMock(bp: Blueprint, pool: PoolQuestion[], seed: number, options: MockOptions = {}): BuildResult {
  const rng = mulberry32(seed);
  const seen = options.seen ?? new Set<string>();
  const published = pool.filter(isPublished);
  const warnings: string[] = [];

  const buckets = [
    { subject: 'ga', branch: 'GA', oneMark: bp.ga.oneMark, twoMark: bp.ga.twoMark },
    ...bp.subjects.map((s) => ({ subject: s.subject, branch: bp.branch as string, oneMark: s.oneMark, twoMark: s.twoMark })),
  ];

  const groups: { section: 'ga' | 'subject'; marks: 1 | 2; picked: PoolQuestion[] }[] = [];
  for (const b of buckets) {
    for (const marks of [1, 2] as const) {
      const need = marks === 1 ? b.oneMark : b.twoMark;
      if (need === 0) continue;
      const candidates = published.filter((q) => q.branch === b.branch && q.subject === b.subject && q.marks === marks);
      const picked = pickBucket(candidates, need, bp.typeMix, bp.difficultyMix, rng, seen);
      if (picked.length < need) warnings.push(`${b.subject}, ${marks}-mark: needed ${need}, found ${picked.length}`);
      groups.push({ section: b.subject === 'ga' ? 'ga' : 'subject', marks, picked });
    }
  }

  let ordered: PoolQuestion[];
  if (options.arrangement === 'bySubject') {
    ordered = groups.flatMap((g) => g.picked);
  } else {
    ordered = [];
    for (const section of ['ga', 'subject'] as const) {
      for (const marks of [1, 2] as const) {
        const part = groups.filter((g) => g.section === section && g.marks === marks).flatMap((g) => g.picked);
        ordered.push(...shuffle(part, rng));
      }
    }
  }
  return finish(ordered, warnings, seed);
}

// ---------- practice tests ----------

export interface PracticeFilters {
  branch: 'CS' | 'DA';
  subjects?: string[]; // include 'ga' to add General Aptitude
  topics?: string[];
  difficulty?: Difficulty | 'any';
  types?: QType[];
  count: number;
}

// Every published question that matches the filters. Also used to show "X questions available".
export function filterPool(pool: PoolQuestion[], f: Omit<PracticeFilters, 'count'>): PoolQuestion[] {
  const subjects = f.subjects && f.subjects.length > 0 ? new Set(f.subjects) : null;
  const topics = f.topics && f.topics.length > 0 ? new Set(f.topics) : null;
  const types = f.types && f.types.length > 0 ? new Set(f.types) : null;
  return pool.filter((q) => {
    if (!isPublished(q)) return false;
    if (subjects) {
      if (!subjects.has(q.subject) || (q.branch !== f.branch && q.branch !== 'GA')) return false;
    } else if (q.branch !== f.branch) {
      return false;
    }
    if (topics && !topics.has(q.topic)) return false;
    if (types && !types.has(q.type)) return false;
    if (f.difficulty && f.difficulty !== 'any' && q.difficulty !== f.difficulty) return false;
    return true;
  });
}

export function buildPractice(f: PracticeFilters, pool: PoolQuestion[], seed: number, seen: ReadonlySet<string> = new Set()): BuildResult {
  const rng = mulberry32(seed);
  const matching = filterPool(pool, f);
  const warnings: string[] = [];

  // Spread across subjects so one big subject cannot crowd out the others.
  const bySubject = new Map<string, PoolQuestion[]>();
  for (const q of matching) bySubject.set(q.subject, [...(bySubject.get(q.subject) ?? []), q]);
  const groups = shuffle([...bySubject.keys()], rng).map((s) => freshFirst(bySubject.get(s)!, seen, rng));
  const picked = shuffle(interleave(groups).slice(0, Math.max(0, f.count)), rng);

  if (picked.length < f.count) warnings.push(`Only ${picked.length} questions match; you asked for ${f.count}`);
  return finish(picked, warnings, seed);
}

// ---------- combined test by difficulty level ----------

// A mixed-subject test at one difficulty. The count is shared between the blueprint's subjects in
// proportion to their marks. If a subject has too few questions at that level, the gap is filled
// from the other subjects.
export function buildByLevel(
  bp: Blueprint,
  level: Difficulty,
  count: number,
  pool: PoolQuestion[],
  seed: number,
  seen: ReadonlySet<string> = new Set(),
): BuildResult {
  const rng = mulberry32(seed);
  const weights: Record<string, number> = {};
  for (const s of bp.subjects) weights[s.subject] = s.oneMark + 2 * s.twoMark;
  const quota = apportion(count, weights, rng);

  const picked: PoolQuestion[] = [];
  const leftovers: PoolQuestion[][] = [];
  for (const s of bp.subjects) {
    const candidates = pool.filter((q) => isPublished(q) && q.branch === bp.branch && q.subject === s.subject && q.difficulty === level);
    const ordered = freshFirst(candidates, seen, rng);
    const take = quota[s.subject] ?? 0;
    picked.push(...ordered.slice(0, take));
    leftovers.push(ordered.slice(take));
  }

  const warnings: string[] = [];
  if (picked.length < count) picked.push(...interleave(leftovers).slice(0, count - picked.length));
  if (picked.length < count) warnings.push(`Only ${picked.length} ${level} questions are available; you asked for ${count}`);
  return finish(shuffle(picked, rng), warnings, seed);
}
