import type { ExamState } from '../components/exam/examState';
import { parseSaved, storageKey } from '../components/exam/persist';

// Everything about a started test that is not the exam state itself: which questions it has,
// when it ends, what kind of test it is. Stored in the browser until Day 12 moves it to a database.

export interface AttemptMeta {
  id: string;
  mode: 'mock' | 'practice';
  title: string;
  branch: 'CS' | 'DA';
  blueprintId: string | null;
  seed: number;
  questionIds: string[];
  durationMinutes: number;
  createdAt: number;
  endsAt: number;
  warnings: string[];
}

// The few parts of the browser's storage that we use. Lets tests use a fake one.
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  key(index: number): string | null;
  readonly length: number;
}

const META_PREFIX = 'mockkaksha:meta:';
export const metaKey = (id: string): string => `${META_PREFIX}${id}`;
const ID_FORMAT = /^[A-Za-z0-9-]{6,64}$/;

// Call this only inside a click handler or an effect, never while a page is being drawn.
export function newAttemptId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildMeta(i: {
  id: string;
  now: number;
  mode: AttemptMeta['mode'];
  title: string;
  branch: AttemptMeta['branch'];
  blueprintId: string | null;
  seed: number;
  questionIds: string[];
  durationMinutes: number;
  warnings: string[];
}): AttemptMeta {
  return {
    id: i.id,
    mode: i.mode,
    title: i.title,
    branch: i.branch,
    blueprintId: i.blueprintId,
    seed: i.seed,
    questionIds: i.questionIds,
    durationMinutes: i.durationMinutes,
    createdAt: i.now,
    endsAt: i.now + i.durationMinutes * 60_000, // the clock starts when the student clicks Start
    warnings: i.warnings,
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

// Returns the saved record, or null if it is missing or damaged. Never throws.
export function parseMeta(raw: string | null): AttemptMeta | null {
  if (!raw) return null;
  let d: unknown;
  try {
    d = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(d)) return null;
  const ok =
    typeof d.id === 'string' && ID_FORMAT.test(d.id) &&
    (d.mode === 'mock' || d.mode === 'practice') &&
    typeof d.title === 'string' &&
    (d.branch === 'CS' || d.branch === 'DA') &&
    (d.blueprintId === null || typeof d.blueprintId === 'string') &&
    isNum(d.seed) &&
    isStrings(d.questionIds) && d.questionIds.length > 0 &&
    isNum(d.durationMinutes) && d.durationMinutes > 0 &&
    isNum(d.createdAt) && isNum(d.endsAt) &&
    isStrings(d.warnings);
  return ok ? (d as unknown as AttemptMeta) : null;
}

export function saveMeta(storage: StorageLike, meta: AttemptMeta): boolean {
  try {
    storage.setItem(metaKey(meta.id), JSON.stringify(meta));
    return true;
  } catch {
    return false; // for example private browsing, or storage is full
  }
}

export function loadMeta(storage: StorageLike, id: string): AttemptMeta | null {
  if (!ID_FORMAT.test(id)) return null;
  try {
    const meta = parseMeta(storage.getItem(metaKey(id)));
    return meta && meta.id === id ? meta : null;
  } catch {
    return null;
  }
}

// All started tests, newest first.
export function listMetas(storage: StorageLike): AttemptMeta[] {
  const found: AttemptMeta[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(META_PREFIX)) {
        const meta = parseMeta(storage.getItem(k));
        if (meta) found.push(meta);
      }
    }
  } catch {
    return [];
  }
  return found.sort((a, b) => b.createdAt - a.createdAt);
}

export type AttemptStatus = 'running' | 'timeUp' | 'submitted';

export function attemptStatus(meta: AttemptMeta, saved: ExamState | null, now: number): AttemptStatus {
  if (saved?.submitted) return 'submitted';
  return now >= (saved?.endsAt ?? meta.endsAt) ? 'timeUp' : 'running';
}

export const msLeft = (meta: AttemptMeta, saved: ExamState | null, now: number): number =>
  Math.max(0, (saved?.endsAt ?? meta.endsAt) - now);

export interface AttemptSummary {
  meta: AttemptMeta;
  status: AttemptStatus;
  msLeft: number;
}

// Joins each started test with its saved exam state, to show a "resume" list.
export function summariseAttempts(storage: StorageLike, now: number): AttemptSummary[] {
  return listMetas(storage).map((meta) => {
    let saved: ExamState | null = null;
    try {
      saved = parseSaved(storage.getItem(storageKey(meta.id)), meta.id, meta.questionIds);
    } catch {
      saved = null;
    }
    return { meta, status: attemptStatus(meta, saved, now), msLeft: msLeft(meta, saved, now) };
  });
}

// Every question the student has already been given, so new tests prefer fresh ones.
export function collectSeen(metas: AttemptMeta[]): Set<string> {
  const seen = new Set<string>();
  for (const m of metas) for (const id of m.questionIds) seen.add(id);
  return seen;
}
