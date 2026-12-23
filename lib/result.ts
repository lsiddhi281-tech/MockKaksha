import type { Question } from './schema';
import { scorePaper, toMarks, type Answer, type Status } from './scoring';

// Turns a finished test into the numbers the result page shows. Pure: no React, no clock.
// All marks come from scorePaper (Day 2), so the marking rules live in exactly one place.

export interface QuestionResult {
  id: string;
  number: number; // position in the paper, starting at 1
  section: 'ga' | 'subject';
  subject: string;
  topic: string;
  type: Question['type'];
  marks: number; // marks available
  difficulty: Question['difficulty'];
  status: Status;
  scored: number; // marks earned (negative for a wrong MCQ)
  thirds: number;
  timeMs: number;
  marked: boolean;
  yourAnswer: Answer;
}

export interface Group {
  key: string;
  questions: number;
  maxMarks: number;
  marks: number;
  correct: number;
  wrong: number;
  unattempted: number;
  attempted: number;
  accuracy: number | null; // correct divided by attempted; null when nothing was attempted
  attemptRate: number; // attempted divided by questions
  timeMs: number;
  timeShare: number; // this group's share of all time spent, 0 to 1
  msPerMark: number | null; // time spent per mark available
}

export interface WeakTopic {
  subject: string;
  topic: string;
  questions: number;
  maxMarks: number;
  marksLost: number; // marks available minus marks earned (negative marks count as lost)
  correct: number;
  wrong: number;
  unattempted: number;
}

export interface Result {
  marks: number;
  maxMarks: number;
  percent: number; // can be negative
  counts: { correct: number; wrong: number; unattempted: number };
  attempted: number;
  accuracy: number | null;
  negativeMarks: number; // marks lost to wrong MCQ answers, as a positive number
  totalTimeMs: number;
  bySection: Group[];
  bySubject: Group[];
  byType: Group[];
  byDifficulty: Group[];
  perQuestion: QuestionResult[];
  weakTopics: WeakTopic[];
}

export interface ResultInput {
  questions: Question[];
  answers: Record<string, Answer | undefined>;
  marked: Record<string, boolean>;
  timeSpent: Record<string, number>;
}

function summarise(key: string, rows: QuestionResult[], totalTime: number): Group {
  const correct = rows.filter((r) => r.status === 'correct').length;
  const wrong = rows.filter((r) => r.status === 'wrong').length;
  const attempted = correct + wrong;
  const maxMarks = rows.reduce((s, r) => s + r.marks, 0);
  const timeMs = rows.reduce((s, r) => s + r.timeMs, 0);
  return {
    key,
    questions: rows.length,
    maxMarks,
    marks: toMarks(rows.reduce((s, r) => s + r.thirds, 0)),
    correct,
    wrong,
    unattempted: rows.length - attempted,
    attempted,
    accuracy: attempted === 0 ? null : correct / attempted,
    attemptRate: rows.length === 0 ? 0 : attempted / rows.length,
    timeMs,
    timeShare: totalTime > 0 ? timeMs / totalTime : 0,
    msPerMark: maxMarks > 0 ? timeMs / maxMarks : null,
  };
}

function groupBy(rows: QuestionResult[], keyOf: (r: QuestionResult) => string, order?: string[]): Group[] {
  const map = new Map<string, QuestionResult[]>();
  for (const r of rows) {
    const k = keyOf(r);
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  const keys = order ? order.filter((k) => map.has(k)) : [...map.keys()]; // first-seen order unless one is given
  const total = rows.reduce((s, r) => s + r.timeMs, 0);
  return keys.map((k) => summarise(k, map.get(k)!, total));
}

export function buildResult(input: ResultInput): Result {
  const { questions, answers, marked, timeSpent } = input;
  const score = scorePaper(questions, answers);

  const perQuestion: QuestionResult[] = score.items.map((item, i) => ({
    id: item.id,
    number: i + 1,
    section: item.section,
    subject: item.subject,
    topic: item.topic,
    type: item.type,
    marks: item.marks,
    difficulty: questions[i].difficulty,
    status: item.status,
    scored: toMarks(item.thirds),
    thirds: item.thirds,
    timeMs: timeSpent[item.id] ?? 0,
    marked: marked[item.id] === true,
    yourAnswer: answers[item.id] ?? null,
  }));

  // Weak topics: where the most marks were lost. One miss in a topic is not a pattern, so a
  // topic needs at least 2 questions in the paper.
  const byTopic = new Map<string, QuestionResult[]>();
  for (const r of perQuestion) {
    const k = `${r.subject}|${r.topic}`;
    byTopic.set(k, [...(byTopic.get(k) ?? []), r]);
  }
  const weakTopics: WeakTopic[] = [...byTopic.values()]
    .filter((rows) => rows.length >= 2)
    .map((rows) => {
      const maxMarks = rows.reduce((s, r) => s + r.marks, 0);
      const earnedThirds = rows.reduce((s, r) => s + r.thirds, 0);
      return {
        subject: rows[0].subject,
        topic: rows[0].topic,
        questions: rows.length,
        maxMarks,
        marksLost: toMarks(maxMarks * 3 - earnedThirds),
        correct: rows.filter((r) => r.status === 'correct').length,
        wrong: rows.filter((r) => r.status === 'wrong').length,
        unattempted: rows.filter((r) => r.status === 'unattempted').length,
      };
    })
    .filter((t) => t.marksLost > 0)
    .sort((a, b) => b.marksLost - a.marksLost || b.questions - a.questions)
    .slice(0, 5);

  const attempted = score.counts.correct + score.counts.wrong;
  return {
    marks: score.marks,
    maxMarks: score.maxMarks,
    percent: score.maxMarks > 0 ? Math.round((score.marks / score.maxMarks) * 1000) / 10 : 0,
    counts: score.counts,
    attempted,
    accuracy: attempted === 0 ? null : score.counts.correct / attempted,
    negativeMarks: score.negativeMarks,
    totalTimeMs: perQuestion.reduce((s, r) => s + r.timeMs, 0),
    bySection: groupBy(perQuestion, (r) => r.section, ['ga', 'subject']),
    bySubject: groupBy(perQuestion, (r) => r.subject),
    byType: groupBy(perQuestion, (r) => r.type, ['MCQ', 'MSQ', 'NAT']),
    byDifficulty: groupBy(perQuestion, (r) => r.difficulty, ['easy', 'medium', 'hard']),
    perQuestion,
    weakTopics,
  };
}
