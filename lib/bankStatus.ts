import type { Blueprint } from './blueprint';
import type { PoolQuestion } from './builder';

export interface BankRow {
  subject: string;
  marks: 1 | 2;
  needed: number; // what one full mock uses
  available: number; // published questions we have
}

// Compares a blueprint with the question bank: can a full mock be built, and what is missing?
export function bankStatus(bp: Blueprint, pool: PoolQuestion[]): { rows: BankRow[]; missing: BankRow[]; ready: boolean } {
  const buckets = [
    { subject: 'ga', branch: 'GA', oneMark: bp.ga.oneMark, twoMark: bp.ga.twoMark },
    ...bp.subjects.map((s) => ({ subject: s.subject, branch: bp.branch as string, oneMark: s.oneMark, twoMark: s.twoMark })),
  ];
  const rows: BankRow[] = [];
  for (const b of buckets) {
    for (const marks of [1, 2] as const) {
      const needed = marks === 1 ? b.oneMark : b.twoMark;
      if (needed === 0) continue;
      const available = pool.filter(
        (q) => q.status === 'published' && q.branch === b.branch && q.subject === b.subject && q.marks === marks,
      ).length;
      rows.push({ subject: b.subject, marks, needed, available });
    }
  }
  const missing = rows.filter((r) => r.available < r.needed);
  return { rows, missing, ready: missing.length === 0 };
}
