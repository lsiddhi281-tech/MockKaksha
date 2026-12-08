import type { Question } from './schema';

// What a student has entered for one question:
//   MCQ / MSQ -> array of chosen option indexes, for example [2]
//   NAT       -> the typed number as text, for example '12.50'
//   nothing   -> null (or missing)
export type Answer = number[] | string | null;
export type Status = 'correct' | 'wrong' | 'unattempted';

// Scores are kept as whole numbers of THIRDS of a mark, so the 1/3 and 2/3
// penalties never create rounding errors. 1 mark = 3 thirds.
export const toMarks = (thirds: number): number => Math.round((thirds / 3) * 100) / 100;

// Numbers the NAT keypad can produce: optional minus, digits, optional decimal point.
// This also rejects things Number() would accept, such as '0x10' or '1e3'.
const NAT_FORMAT = /^-?(\d+\.?\d*|\.\d+)$/;

export function isAttempted(a: Answer | undefined): boolean {
  if (a === null || a === undefined) return false;
  if (Array.isArray(a)) return a.length > 0;
  return a.trim() !== '';
}

export function evaluate(q: Question, a: Answer | undefined): { status: Status; thirds: number } {
  if (!isAttempted(a)) return { status: 'unattempted', thirds: 0 };

  if (q.type === 'MCQ') {
    const picked = Array.isArray(a) ? a : [];
    const right = picked.length === 1 && picked[0] === q.answer?.[0];
    // wrong 1-mark answer: minus 1 third. wrong 2-mark answer: minus 2 thirds.
    return right ? { status: 'correct', thirds: q.marks * 3 } : { status: 'wrong', thirds: -q.marks };
  }

  if (q.type === 'MSQ') {
    const picked = new Set(Array.isArray(a) ? a : []);
    const key = new Set(q.answer ?? []);
    const same = picked.size === key.size && [...picked].every((x) => key.has(x));
    // exact match only: no partial marks and no negative marks
    return same ? { status: 'correct', thirds: q.marks * 3 } : { status: 'wrong', thirds: 0 };
  }

  // NAT: no negative marks
  const text = typeof a === 'string' ? a.trim() : '';
  const value = NAT_FORMAT.test(text) ? Number(text) : NaN;
  const nat = q.nat;
  const ok = nat !== undefined && Number.isFinite(value) && value >= nat.min - 1e-9 && value <= nat.max + 1e-9;
  return ok ? { status: 'correct', thirds: q.marks * 3 } : { status: 'wrong', thirds: 0 };
}

export const scoreInThirds = (q: Question, a: Answer | undefined): number => evaluate(q, a).thirds;

// ---------- whole paper ----------

export interface ScoredQuestion {
  id: string;
  subject: string;
  topic: string;
  type: Question['type'];
  marks: number;
  section: 'ga' | 'subject';
  status: Status;
  thirds: number;
}

export interface PaperScore {
  items: ScoredQuestion[];
  thirds: number;
  marks: number;
  maxMarks: number;
  negativeMarks: number; // marks lost to wrong MCQ answers, shown as a positive number
  counts: { correct: number; wrong: number; unattempted: number };
}

export function scorePaper(questions: Question[], answers: Record<string, Answer | undefined>): PaperScore {
  const items: ScoredQuestion[] = questions.map((q) => {
    const { status, thirds } = evaluate(q, answers[q.id]);
    return {
      id: q.id,
      subject: q.subject,
      topic: q.topic,
      type: q.type,
      marks: q.marks,
      section: q.branch === 'GA' ? 'ga' : 'subject',
      status,
      thirds,
    };
  });
  const thirds = items.reduce((sum, i) => sum + i.thirds, 0);
  const negativeThirds = items.reduce((sum, i) => sum + (i.thirds < 0 ? -i.thirds : 0), 0);
  const counts = { correct: 0, wrong: 0, unattempted: 0 };
  for (const i of items) counts[i.status]++;
  return {
    items,
    thirds,
    marks: toMarks(thirds),
    maxMarks: items.reduce((sum, i) => sum + i.marks, 0),
    negativeMarks: toMarks(negativeThirds),
    counts,
  };
}

// ---------- grouping for the result page ----------

export interface Group {
  key: string;
  questions: number;
  marks: number;
  maxMarks: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracy: number | null; // correct divided by attempted; null when nothing was attempted
}

function group(items: ScoredQuestion[], keyOf: (i: ScoredQuestion) => string): Record<string, Group> {
  const thirdsByKey: Record<string, number> = {};
  const out: Record<string, Group> = {};
  for (const i of items) {
    const k = keyOf(i);
    const g = (out[k] ??= { key: k, questions: 0, marks: 0, maxMarks: 0, correct: 0, wrong: 0, unattempted: 0, accuracy: null });
    g.questions++;
    g.maxMarks += i.marks;
    g[i.status]++;
    thirdsByKey[k] = (thirdsByKey[k] ?? 0) + i.thirds;
  }
  for (const g of Object.values(out)) {
    g.marks = toMarks(thirdsByKey[g.key]);
    const attempted = g.correct + g.wrong;
    g.accuracy = attempted === 0 ? null : g.correct / attempted;
  }
  return out;
}

export function summarise(score: PaperScore) {
  return {
    bySection: group(score.items, (i) => i.section),
    bySubject: group(score.items, (i) => i.subject),
    byType: group(score.items, (i) => i.type),
  };
}
