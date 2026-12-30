import 'server-only';
import type { ResultSummary } from '../apiTypes';
import type { Question } from '../schema';
import type { Snapshot } from '../snapshot';
import { createSupabaseAdmin } from '../supabase/admin';
import type { AttemptListItem, AttemptRecord, Repo } from './repo';

// The real database. Every query names the user, so one student can never reach another's data.

type Row = Record<string, unknown>;
const iso = (ms: number) => new Date(ms).toISOString();
const ms = (v: unknown) => Date.parse(String(v));

function toRecord(r: Row): AttemptRecord {
  return {
    id: r.id as string,
    userId: r.user_id as string,
    mode: r.mode as 'mock' | 'practice',
    title: r.title as string,
    branch: r.branch as 'CS' | 'DA',
    blueprintId: (r.blueprint_id as string | null) ?? null,
    seed: Number(r.seed),
    questionIds: r.question_ids as string[],
    paper: r.paper as Question[],
    durationMinutes: Number(r.duration_minutes),
    startedAt: ms(r.started_at),
    endsAt: ms(r.ends_at),
    status: r.status as 'in_progress' | 'submitted',
    state: (r.state as Snapshot | null) ?? null,
    result: (r.result as ResultSummary | null) ?? null,
    submittedAt: r.submitted_at ? ms(r.submitted_at) : null,
  };
}

export function createSupabaseRepo(): Repo {
  const db = createSupabaseAdmin();
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  return {
    async insertAttempt(a) {
      const { error } = await db.from('attempts').insert({
        id: a.id, user_id: a.userId, mode: a.mode, title: a.title, branch: a.branch, blueprint_id: a.blueprintId,
        seed: a.seed, question_ids: a.questionIds, paper: a.paper, duration_minutes: a.durationMinutes,
        started_at: iso(a.startedAt), ends_at: iso(a.endsAt),
      });
      check(error);
    },

    async getAttempt(id, userId) {
      const { data, error } = await db.from('attempts').select('*').eq('id', id).eq('user_id', userId).maybeSingle();
      check(error);
      return data ? toRecord(data as Row) : null;
    },

    async saveState(id, userId, state) {
      const { data, error } = await db
        .from('attempts')
        .update({ state })
        .eq('id', id)
        .eq('user_id', userId)
        .eq('status', 'in_progress') // a finished test can never be changed
        .select('id');
      check(error);
      return (data?.length ?? 0) > 0;
    },

    async finalize(id, userId, patch) {
      const { data, error } = await db
        .from('attempts')
        .update({
          status: 'submitted',
          state: patch.state,
          result: patch.result,
          score_marks: patch.result.marks,
          score_max: patch.result.maxMarks,
          submitted_at: iso(patch.submittedAt),
        })
        .eq('id', id)
        .eq('user_id', userId)
        .eq('status', 'in_progress') // only the first call can close it
        .select('id');
      check(error);
      return (data?.length ?? 0) > 0;
    },

    async listAttempts(userId, limit): Promise<AttemptListItem[]> {
      const { data, error } = await db
        .from('attempts')
        .select('id,title,mode,status,started_at,ends_at,duration_minutes,question_ids,score_marks,score_max')
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .limit(limit);
      check(error);
      return ((data ?? []) as Row[]).map((r) => ({
        id: r.id as string,
        title: r.title as string,
        mode: r.mode as 'mock' | 'practice',
        status: r.status as 'in_progress' | 'submitted',
        startedAt: ms(r.started_at),
        endsAt: ms(r.ends_at),
        durationMinutes: Number(r.duration_minutes),
        questionCount: (r.question_ids as string[]).length,
        marks: r.score_marks === null ? null : Number(r.score_marks),
        maxMarks: r.score_max === null ? null : Number(r.score_max),
      }));
    },

    async recentQuestionIds(userId, attempts) {
      const { data, error } = await db
        .from('attempts')
        .select('question_ids')
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .limit(attempts);
      check(error);
      return ((data ?? []) as Row[]).flatMap((r) => r.question_ids as string[]);
    },

    async countStartsSince(userId, since) {
      const { count, error } = await db
        .from('attempts')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('started_at', iso(since));
      check(error);
      return count ?? 0;
    },

    async insertReport(r) {
      const { error } = await db
        .from('error_reports')
        .insert({ user_id: r.userId, attempt_id: r.attemptId, question_id: r.questionId, message: r.message });
      check(error);
    },
  };
}
