import type { AttemptListItem, AttemptRecord, NewAttempt, Repo } from '../../lib/server/repo';

// A pretend database that lives in memory, so the rules can be tested without Supabase.
export class MemoryRepo implements Repo {
  attempts = new Map<string, AttemptRecord>();
  reports: { userId: string; attemptId: string; questionId: string; message: string }[] = [];
  finalizeCalls = 0;

  async insertAttempt(a: NewAttempt) {
    this.attempts.set(a.id, { ...a, status: 'in_progress', state: null, result: null, submittedAt: null });
  }
  async getAttempt(id: string, userId: string) {
    const r = this.attempts.get(id);
    return r && r.userId === userId ? structuredClone(r) : null;
  }
  async saveState(id: string, userId: string, state: AttemptRecord['state'] & object) {
    const r = this.attempts.get(id);
    if (!r || r.userId !== userId || r.status !== 'in_progress') return false;
    r.state = structuredClone(state);
    return true;
  }
  async finalize(id: string, userId: string, patch: { state: NonNullable<AttemptRecord['state']>; result: NonNullable<AttemptRecord['result']>; submittedAt: number }) {
    this.finalizeCalls++;
    const r = this.attempts.get(id);
    if (!r || r.userId !== userId || r.status !== 'in_progress') return false;
    r.status = 'submitted';
    r.state = structuredClone(patch.state);
    r.result = patch.result;
    r.submittedAt = patch.submittedAt;
    return true;
  }
  async listAttempts(userId: string, limit: number): Promise<AttemptListItem[]> {
    return [...this.attempts.values()]
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.startedAt - a.startedAt)
      .slice(0, limit)
      .map((r) => ({
        id: r.id, title: r.title, mode: r.mode, status: r.status, startedAt: r.startedAt, endsAt: r.endsAt,
        durationMinutes: r.durationMinutes, questionCount: r.questionIds.length,
        marks: r.result?.marks ?? null, maxMarks: r.result?.maxMarks ?? null,
      }));
  }
  async recentQuestionIds(userId: string, attempts: number) {
    return [...this.attempts.values()]
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.startedAt - a.startedAt)
      .slice(0, attempts)
      .flatMap((r) => r.questionIds);
  }
  async countStartsSince(userId: string, since: number) {
    return [...this.attempts.values()].filter((r) => r.userId === userId && r.startedAt >= since).length;
  }
  async insertReport(r: { userId: string; attemptId: string; questionId: string; message: string }) {
    this.reports.push(r);
  }
}
