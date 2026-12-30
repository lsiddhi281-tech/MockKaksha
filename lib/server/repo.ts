import type { ResultSummary } from '../apiTypes';
import type { Question } from '../schema';
import type { Snapshot } from '../snapshot';

// Everything the server needs from the database, as a plain list of functions. The real version
// talks to Supabase; tests use an in-memory copy, so the rules can be checked without a database.

export interface AttemptRecord {
  id: string;
  userId: string;
  mode: 'mock' | 'practice';
  title: string;
  branch: 'CS' | 'DA';
  blueprintId: string | null;
  seed: number;
  questionIds: string[];
  paper: Question[]; // a full copy of the questions, so history never changes when the bank is edited
  durationMinutes: number;
  startedAt: number; // milliseconds since 1970
  endsAt: number;
  status: 'in_progress' | 'submitted';
  state: Snapshot | null;
  result: ResultSummary | null;
  submittedAt: number | null;
}

export type NewAttempt = Pick<
  AttemptRecord,
  'id' | 'userId' | 'mode' | 'title' | 'branch' | 'blueprintId' | 'seed' | 'questionIds' | 'paper' | 'durationMinutes' | 'startedAt' | 'endsAt'
>;

export interface AttemptListItem {
  id: string;
  title: string;
  mode: 'mock' | 'practice';
  status: 'in_progress' | 'submitted';
  startedAt: number;
  endsAt: number;
  durationMinutes: number;
  questionCount: number;
  marks: number | null;
  maxMarks: number | null;
}

export interface Repo {
  insertAttempt(a: NewAttempt): Promise<void>;
  getAttempt(id: string, userId: string): Promise<AttemptRecord | null>;
  /** Saves progress. Returns false if the test is no longer in progress. */
  saveState(id: string, userId: string, state: Snapshot): Promise<boolean>;
  /** Closes the test. Returns true only for the call that actually closed it (safe to call twice). */
  finalize(id: string, userId: string, patch: { state: Snapshot; result: ResultSummary; submittedAt: number }): Promise<boolean>;
  listAttempts(userId: string, limit: number): Promise<AttemptListItem[]>;
  recentQuestionIds(userId: string, attempts: number): Promise<string[]>;
  countStartsSince(userId: string, since: number): Promise<number>;
  insertReport(r: { userId: string; attemptId: string; questionId: string; message: string }): Promise<void>;
}
