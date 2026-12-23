import type { Answer } from '../../lib/scoring';

// The palette shows one of these five states for every question.
export type PaletteStatus = 'notVisited' | 'notAnswered' | 'answered' | 'marked' | 'answeredMarked';

// Only raw facts are stored here. The palette colour is worked out from them by statusOf().
export interface ExamState {
  attemptId: string;
  questionIds: string[]; // paper order
  current: number; // index of the question on screen
  answers: Record<string, Answer>;
  visited: Record<string, boolean>;
  marked: Record<string, boolean>; // marked for review
  endsAt: number; // epoch milliseconds
  submitted: boolean;
  timeSpent: Record<string, number>; // milliseconds spent on each question
  enteredAt: number; // when the question on screen was opened (0 = clock not started yet)
}

export type Action =
  | { type: 'enter'; now: number } // starts the clock on the first question
  | { type: 'goto'; index: number; now?: number }
  | { type: 'answer'; id: string; value: Answer }
  | { type: 'clear'; id: string }
  | { type: 'mark'; id: string; value: boolean }
  | { type: 'submit'; now?: number }
  | { type: 'restore'; state: ExamState };

export function createInitialState(attemptId: string, questionIds: string[], endsAt: number): ExamState {
  return {
    attemptId,
    questionIds,
    current: 0,
    answers: {},
    // the first question is on screen from the start, so it counts as visited
    visited: questionIds.length > 0 ? { [questionIds[0]]: true } : {},
    marked: {},
    endsAt,
    submitted: false,
    timeSpent: {},
    enteredAt: 0,
  };
}

export function hasAnswer(a: Answer | undefined): boolean {
  if (a === null || a === undefined) return false;
  if (Array.isArray(a)) return a.length > 0;
  return a.trim() !== '';
}

export function statusOf(s: ExamState, id: string): PaletteStatus {
  const answered = hasAnswer(s.answers[id]);
  if (s.marked[id]) return answered ? 'answeredMarked' : 'marked';
  if (answered) return 'answered';
  return s.visited[id] ? 'notAnswered' : 'notVisited';
}

// Adds the time since the current question was opened to that question, and restarts the stopwatch.
// `now` is passed in (not read here) so the reducer stays pure. Time after the exam end is not counted.
function accrue(s: ExamState, now: number | undefined): Partial<ExamState> {
  if (now === undefined || s.submitted) return {};
  if (s.enteredAt <= 0) return { enteredAt: now };
  const id = s.questionIds[s.current];
  const spent = Math.max(0, Math.min(now, s.endsAt) - s.enteredAt);
  return { timeSpent: { ...s.timeSpent, [id]: (s.timeSpent[id] ?? 0) + spent }, enteredAt: now };
}

export function reducer(s: ExamState, a: Action): ExamState {
  switch (a.type) {
    case 'enter':
      return s.enteredAt > 0 || s.submitted ? s : { ...s, enteredAt: a.now };
    case 'goto': {
      if (a.index < 0 || a.index >= s.questionIds.length) return s; // ignore impossible moves
      const id = s.questionIds[a.index];
      return { ...s, ...accrue(s, a.now), current: a.index, visited: { ...s.visited, [id]: true } };
    }
    case 'answer':
      if (s.submitted) return s; // nothing can change after submission
      return { ...s, answers: { ...s.answers, [a.id]: a.value } };
    case 'clear':
      if (s.submitted) return s;
      return { ...s, answers: { ...s.answers, [a.id]: null } };
    case 'mark':
      if (s.submitted) return s;
      return { ...s, marked: { ...s.marked, [a.id]: a.value } };
    case 'submit':
      return { ...s, ...accrue(s, a.now), submitted: true };
    case 'restore':
      return a.state;
  }
}
