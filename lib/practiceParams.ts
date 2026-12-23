import type { Question } from './schema';

// The practice form lives in the web address, so a setup can be bookmarked and Back works.
// This file turns the address into a checked form state and back again. No React in here.

export type Branch = 'CS' | 'DA';
export type QType = Question['type'];
export type Level = 'any' | 'easy' | 'medium' | 'hard';

// For each branch: subject id -> its topic ids. General Aptitude ('ga') is offered to both branches.
export type Catalog = Record<Branch, Record<string, string[]>>;

export interface PracticeState {
  branch: Branch;
  subjects: string[]; // empty means every subject
  topics: string[]; // empty means every topic of the chosen subjects
  difficulty: Level;
  types: QType[]; // empty means all three types
  count: number;
}

export const MIN_COUNT = 5;
export const MAX_COUNT = 65;
export const DEFAULT_COUNT = 20;

export const defaultPractice = (): PracticeState => ({
  branch: 'CS',
  subjects: [],
  topics: [],
  difficulty: 'any',
  types: [],
  count: DEFAULT_COUNT,
});

type Raw = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
const csv = (v: string | string[] | undefined): string[] =>
  (first(v) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const unique = <T>(list: T[]): T[] => [...new Set(list)];
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

export const clampCount = (n: number): number => Math.min(MAX_COUNT, Math.max(MIN_COUNT, Math.round(n)));

// Anything unknown or invalid is dropped, so a hand-edited address can never break the page.
export function parsePracticeParams(raw: Raw, catalog: Catalog): PracticeState {
  const branch: Branch = first(raw.branch) === 'DA' ? 'DA' : 'CS';
  const subjectTopics = catalog[branch];
  const subjects = unique(csv(raw.subjects).filter((s) => has(subjectTopics, s)));
  const topics = unique(csv(raw.topics).filter((t) => subjects.some((s) => subjectTopics[s].includes(t))));
  const level = first(raw.difficulty);
  const difficulty: Level = level === 'easy' || level === 'medium' || level === 'hard' ? level : 'any';
  const types = unique(csv(raw.types).filter((t): t is QType => t === 'MCQ' || t === 'MSQ' || t === 'NAT'));
  const rawCount = first(raw.count)?.trim();
  const n = rawCount ? Number(rawCount) : NaN; // an empty value means "not given"
  const count = Number.isFinite(n) ? clampCount(n) : DEFAULT_COUNT;
  return { branch, subjects, topics, difficulty, types, count };
}

export function practiceToQuery(s: PracticeState): string {
  const p = new URLSearchParams();
  p.set('branch', s.branch);
  if (s.subjects.length > 0) p.set('subjects', s.subjects.join(','));
  if (s.topics.length > 0) p.set('topics', s.topics.join(','));
  if (s.difficulty !== 'any') p.set('difficulty', s.difficulty);
  if (s.types.length > 0) p.set('types', s.types.join(','));
  p.set('count', String(s.count));
  return p.toString();
}
