import { z } from 'zod';
import { hasAnswer, type ExamState } from '../components/exam/examState';
import { MAX_LENGTH } from '../components/exam/natInput';
import type { Question } from './schema';
import type { Answer } from './scoring';

// What the browser sends the server while a test runs, and what the server stores:
// the student's progress, without the parts the server owns (end time, question list, submitted flag).
export interface Snapshot {
  current: number;
  answers: Record<string, Answer>;
  marked: Record<string, boolean>;
  visited: Record<string, boolean>;
  timeSpent: Record<string, number>;
  enteredAt: number;
}

export const emptySnapshot = (): Snapshot => ({ current: 0, answers: {}, marked: {}, visited: {}, timeSpent: {}, enteredAt: 0 });

export function stateToSnapshot(s: ExamState): Snapshot {
  const answers: Record<string, Answer> = {};
  for (const [id, a] of Object.entries(s.answers)) if (hasAnswer(a)) answers[id] = a;
  const marked: Record<string, boolean> = {};
  for (const [id, m] of Object.entries(s.marked)) if (m) marked[id] = true;
  return { current: s.current, answers, marked, visited: { ...s.visited }, timeSpent: { ...s.timeSpent }, enteredAt: s.enteredAt };
}

export function snapshotToState(base: { attemptId: string; questionIds: string[]; endsAt: number }, snap: Snapshot | null): ExamState {
  const last = Math.max(0, base.questionIds.length - 1);
  const current = snap ? Math.min(Math.max(0, snap.current), last) : 0;
  const visited = { ...(snap?.visited ?? {}) };
  if (base.questionIds[current]) visited[base.questionIds[current]] = true; // the question on screen counts as visited
  return {
    attemptId: base.attemptId,
    questionIds: base.questionIds,
    current,
    answers: { ...(snap?.answers ?? {}) },
    visited,
    marked: { ...(snap?.marked ?? {}) },
    endsAt: base.endsAt,
    submitted: false,
    timeSpent: { ...(snap?.timeSpent ?? {}) },
    enteredAt: snap?.enteredAt ?? 0,
  };
}

// ---------- checking what the browser sends (never trust it) ----------

const Key = z.string().min(1).max(80);
const SnapshotSchema = z.object({
  current: z.number().int().min(0).max(10_000),
  answers: z.record(Key, z.union([z.array(z.number().int().min(0).max(50)).max(10), z.string().max(MAX_LENGTH), z.null()])),
  marked: z.record(Key, z.boolean()),
  visited: z.record(Key, z.boolean()),
  timeSpent: z.record(Key, z.number().min(0).max(1e10)),
  enteredAt: z.number().min(0).max(1e15),
});
const MAX_KEYS = 500;
const NAT_TEXT = /^-?(\d+\.?\d*|\.\d+)$/; // what the on-screen keypad can produce

type Checkable = Pick<Question, 'id' | 'type' | 'options'>;

function cleanAnswer(q: Checkable, a: Answer): Answer {
  if (a === null) return null;
  const n = q.options?.length ?? 0;
  if (q.type === 'MCQ') {
    return Array.isArray(a) && a.length === 1 && a[0] < n ? [a[0]] : null;
  }
  if (q.type === 'MSQ') {
    if (!Array.isArray(a) || a.length === 0 || new Set(a).size !== a.length || a.some((i) => i >= n)) return null;
    return [...a].sort((x, y) => x - y);
  }
  return typeof a === 'string' && NAT_TEXT.test(a.trim()) ? a.trim() : null;
}

// Returns a safe snapshot, or null if the data is not even the right shape.
// Unknown questions are dropped and impossible answers are removed, so the stored data is always valid.
export function sanitizeSnapshot(raw: unknown, questions: Checkable[], maxTimeMs: number): Snapshot | null {
  const parsed = SnapshotSchema.safeParse(raw);
  if (!parsed.success) return null;
  const d = parsed.data;
  if ([d.answers, d.marked, d.visited, d.timeSpent].some((o) => Object.keys(o).length > MAX_KEYS)) return null;

  const byId = new Map(questions.map((q) => [q.id, q]));
  const out = emptySnapshot();
  out.current = Math.min(d.current, Math.max(0, questions.length - 1));
  out.enteredAt = d.enteredAt;
  for (const [id, a] of Object.entries(d.answers)) {
    const q = byId.get(id);
    if (!q) continue;
    const clean = cleanAnswer(q, a);
    if (clean !== null) out.answers[id] = clean;
  }
  for (const [id, m] of Object.entries(d.marked)) if (byId.has(id) && m) out.marked[id] = true;
  for (const [id, v] of Object.entries(d.visited)) if (byId.has(id) && v) out.visited[id] = true;
  for (const [id, t] of Object.entries(d.timeSpent)) if (byId.has(id)) out.timeSpent[id] = Math.min(t, maxTimeMs);
  return out;
}
