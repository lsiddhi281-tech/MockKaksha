import { z } from 'zod';
import type { AttemptViewResponse, ResultSummary, ReviewResponse } from '../apiTypes';
import type { Blueprint } from '../blueprint';
import { buildMock, buildPractice, durationMinutes, type PracticeFilters } from '../builder';
import { toPublicQuestion } from '../publicQuestion';
import { buildResult } from '../result';
import type { Question } from '../schema';
import { emptySnapshot, sanitizeSnapshot, type Snapshot } from '../snapshot';
import { practiceTitle } from '../titles';
import type { AttemptRecord, Repo } from './repo';
import { MAX_STARTS_PER_HOUR, deadlinePassed } from './rules';

// All the rules for tests, written as plain functions that take their helpers as arguments.
// The web routes are thin wrappers around these, and the tests run them against an in-memory database.

export interface Deps {
  repo: Repo;
  now(): number;
  newId(): string;
  newSeed(): number;
  pool: Question[]; // published questions with answer keys. Never sent to the browser while a test runs
  loadBlueprint(id: string): Blueprint; // throws if unknown
  branchNames: Record<'CS' | 'DA', string>;
  subjectNames: Record<string, string>;
}

export type ErrorCode = 'bad_request' | 'not_found' | 'conflict' | 'time_up' | 'rate_limited' | 'bank_incomplete';
export type Out<T> = { ok: true; data: T } | { ok: false; error: ErrorCode };
const ok = <T>(data: T): Out<T> => ({ ok: true, data });
const fail = (error: ErrorCode): Out<never> => ({ ok: false, error });

export const HTTP_STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  not_found: 404,
  conflict: 409,
  time_up: 410,
  rate_limited: 429,
  bank_incomplete: 503,
};

// ---------- starting a test ----------

const StartSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('mock'), blueprintId: z.string().regex(/^[a-z0-9-]{1,40}$/) }),
  z.object({
    kind: z.literal('practice'),
    filters: z.object({
      branch: z.enum(['CS', 'DA']),
      subjects: z.array(z.string().max(20)).max(30),
      topics: z.array(z.string().max(40)).max(100),
      difficulty: z.enum(['any', 'easy', 'medium', 'hard']),
      types: z.array(z.enum(['MCQ', 'MSQ', 'NAT'])).max(3),
      count: z.number().int().min(5).max(65),
    }),
  }),
]);

export async function startAttempt(deps: Deps, userId: string, raw: unknown): Promise<Out<{ id: string; endsAt: number }>> {
  const parsed = StartSchema.safeParse(raw);
  if (!parsed.success) return fail('bad_request');
  const input = parsed.data;
  const now = deps.now();

  if ((await deps.repo.countStartsSince(userId, now - 3_600_000)) >= MAX_STARTS_PER_HOUR) return fail('rate_limited');
  const seen = new Set(await deps.repo.recentQuestionIds(userId, 20));
  const seed = deps.newSeed();

  let ids: string[];
  let title: string;
  let branch: 'CS' | 'DA';
  let blueprintId: string | null = null;
  let minutes: number;

  if (input.kind === 'mock') {
    let bp: Blueprint;
    try {
      bp = deps.loadBlueprint(input.blueprintId);
    } catch {
      return fail('bad_request');
    }
    const built = buildMock(bp, deps.pool, seed, { seen });
    if (built.warnings.length > 0) return fail('bank_incomplete'); // a mock must be complete
    ids = built.questionIds;
    branch = bp.branch;
    blueprintId = bp.id;
    title = `${deps.branchNames[bp.branch]}: full mock`;
    minutes = bp.durationMinutes;
  } else {
    const filters: PracticeFilters = input.filters;
    const built = buildPractice(filters, deps.pool, seed, seen);
    if (built.questionIds.length === 0) return fail('bank_incomplete');
    ids = built.questionIds;
    branch = filters.branch;
    title = practiceTitle(filters, deps.subjectNames, deps.branchNames[filters.branch]);
    const byId = new Map(deps.pool.map((q) => [q.id, q]));
    minutes = durationMinutes(ids.map((id) => byId.get(id)!));
  }

  const byId = new Map(deps.pool.map((q) => [q.id, q]));
  const paper = ids.map((id) => byId.get(id)!);
  const id = deps.newId();
  await deps.repo.insertAttempt({
    id, userId, mode: input.kind, title, branch, blueprintId, seed, questionIds: ids, paper,
    durationMinutes: minutes, startedAt: now, endsAt: now + minutes * 60_000,
  });
  return ok({ id, endsAt: now + minutes * 60_000 });
}

// ---------- closing a test ----------

function summaryOf(rec: AttemptRecord, snap: Snapshot): ResultSummary {
  const r = buildResult({ questions: rec.paper, answers: snap.answers, marked: snap.marked, timeSpent: snap.timeSpent });
  return { marks: r.marks, maxMarks: r.maxMarks, percent: r.percent, counts: r.counts };
}

async function close(deps: Deps, rec: AttemptRecord, state: Snapshot | null): Promise<{ summary: ResultSummary; state: Snapshot; closedNow: boolean }> {
  const snap = state ?? emptySnapshot();
  const summary = summaryOf(rec, snap);
  const closedNow = await deps.repo.finalize(rec.id, rec.userId, { state: snap, result: summary, submittedAt: deps.now() });
  return { summary, state: snap, closedNow };
}

// ---------- opening a test ----------

export async function getAttemptView(deps: Deps, userId: string, id: string): Promise<Out<AttemptViewResponse>> {
  const rec = await deps.repo.getAttempt(id, userId);
  if (!rec) return fail('not_found');

  // A student who left and never came back: close the test now, using the last saved progress.
  if (rec.status === 'in_progress' && deadlinePassed(rec.endsAt, deps.now())) {
    await close(deps, rec, rec.state);
    return ok({ status: 'submitted', attempt: { id: rec.id, title: rec.title, branch: rec.branch } });
  }
  if (rec.status === 'submitted') return ok({ status: 'submitted', attempt: { id: rec.id, title: rec.title, branch: rec.branch } });

  return ok({
    status: 'in_progress',
    attempt: {
      id: rec.id, title: rec.title, mode: rec.mode, branch: rec.branch, startedAt: rec.startedAt,
      endsAt: rec.endsAt, durationMinutes: rec.durationMinutes, questionIds: rec.questionIds,
    },
    snapshot: rec.state,
    questions: rec.paper.map(toPublicQuestion), // no answer keys
    serverNow: deps.now(),
  });
}

// ---------- saving progress ----------

export async function saveState(deps: Deps, userId: string, id: string, raw: unknown): Promise<Out<{ serverNow: number }>> {
  const rec = await deps.repo.getAttempt(id, userId);
  if (!rec) return fail('not_found');
  if (rec.status === 'submitted') return fail('conflict');
  if (deadlinePassed(rec.endsAt, deps.now())) {
    await close(deps, rec, rec.state); // answers that arrive after the deadline are never stored
    return fail('time_up');
  }
  const snap = sanitizeSnapshot(raw, rec.paper, rec.durationMinutes * 60_000);
  if (!snap) return fail('bad_request');
  if (!(await deps.repo.saveState(id, userId, snap))) return fail('conflict');
  return ok({ serverNow: deps.now() });
}

// ---------- submitting ----------

export async function submitAttempt(deps: Deps, userId: string, id: string, raw: unknown): Promise<Out<{ already: boolean; summary: ResultSummary | null }>> {
  const rec = await deps.repo.getAttempt(id, userId);
  if (!rec) return fail('not_found');
  if (rec.status === 'submitted') return ok({ already: true, summary: rec.result });

  // The final progress sent with the click counts only if it arrived in time. Otherwise (or if it is
  // malformed) we use what was last saved: submitting must never fail because of a bad payload.
  let state = rec.state;
  if (raw !== undefined && !deadlinePassed(rec.endsAt, deps.now())) {
    state = sanitizeSnapshot(raw, rec.paper, rec.durationMinutes * 60_000) ?? rec.state;
  }
  const closed = await close(deps, rec, state);
  return ok({ already: !closed.closedNow, summary: closed.summary });
}

// ---------- the result, with answers ----------

export async function getReview(deps: Deps, userId: string, id: string): Promise<Out<ReviewResponse>> {
  const rec = await deps.repo.getAttempt(id, userId);
  if (!rec) return fail('not_found');

  let state = rec.state;
  let summary = rec.result;
  if (rec.status === 'in_progress') {
    if (!deadlinePassed(rec.endsAt, deps.now())) return fail('conflict'); // answers stay hidden until the test is over
    const closed = await close(deps, rec, rec.state);
    state = closed.state;
    summary = closed.summary;
  }
  const snap = state ?? emptySnapshot();
  return ok({
    title: rec.title,
    branch: rec.branch,
    questions: rec.paper,
    answers: snap.answers,
    marked: snap.marked,
    timeSpent: snap.timeSpent,
    summary,
  });
}

// ---------- reporting an error in a question ----------

const ReportSchema = z.object({
  attemptId: z.string().min(1).max(80),
  questionId: z.string().min(1).max(80),
  message: z.string().trim().min(1).max(1000),
});

export async function addErrorReport(deps: Deps, userId: string, raw: unknown): Promise<Out<Record<string, never>>> {
  const parsed = ReportSchema.safeParse(raw);
  if (!parsed.success) return fail('bad_request');
  const rec = await deps.repo.getAttempt(parsed.data.attemptId, userId);
  if (!rec || !rec.questionIds.includes(parsed.data.questionId)) return fail('not_found');
  await deps.repo.insertReport({ userId, ...parsed.data });
  return ok({});
}
