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
}

export type Action =
  | { type: 'goto'; index: number }
  | { type: 'answer'; id: string; value: Answer }
  | { type: 'clear'; id: string }
  | { type: 'mark'; id: string; value: boolean }
  | { type: 'submit' }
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

export function reducer(s: ExamState, a: Action): ExamState {
  switch (a.type) {
    case 'goto': {
      if (a.index < 0 || a.index >= s.questionIds.length) return s; // ignore impossible moves
      const id = s.questionIds[a.index];
      return { ...s, current: a.index, visited: { ...s.visited, [id]: true } };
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
      return { ...s, submitted: true };
    case 'restore':
      return a.state;
  }
}
