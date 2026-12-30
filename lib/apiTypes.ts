import type { PublicQuestion } from './publicQuestion';
import type { Question } from './schema';
import type { Answer } from './scoring';
import type { Snapshot } from './snapshot';

// The shapes of what our server sends the browser. Types only: nothing here runs.

export interface ResultSummary {
  marks: number;
  maxMarks: number;
  percent: number;
  counts: { correct: number; wrong: number; unattempted: number };
}

export interface AttemptInfo {
  id: string;
  title: string;
  mode: 'mock' | 'practice';
  branch: 'CS' | 'DA';
  startedAt: number;
  endsAt: number;
  durationMinutes: number;
  questionIds: string[];
}

export type AttemptViewResponse =
  | { status: 'in_progress'; attempt: AttemptInfo; snapshot: Snapshot | null; questions: PublicQuestion[]; serverNow: number }
  | { status: 'submitted'; attempt: Pick<AttemptInfo, 'id' | 'title' | 'branch'> };

export interface ReviewResponse {
  title: string;
  branch: 'CS' | 'DA';
  questions: Question[]; // with answer keys: only ever sent after the test is submitted
  answers: Record<string, Answer>;
  marked: Record<string, boolean>;
  timeSpent: Record<string, number>;
  summary: ResultSummary | null;
}
