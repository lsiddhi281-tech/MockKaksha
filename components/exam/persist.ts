import type { ExamState } from './examState';

export const storageKey = (attemptId: string): string => `mockkaksha:attempt:${attemptId}`;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const validAnswer = (v: unknown): boolean =>
  v === null || typeof v === 'string' || (Array.isArray(v) && v.every((n) => Number.isInteger(n)));

// Turns saved text back into an ExamState, or returns null if it is missing, damaged,
// or belongs to a different attempt or a different paper. Never throws.
export function parseSaved(raw: string | null, attemptId: string, questionIds: string[]): ExamState | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;

  const { attemptId: id, questionIds: ids, current, answers, visited, marked, endsAt, submitted } = data;
  if (id !== attemptId) return null;
  if (!Array.isArray(ids) || ids.length !== questionIds.length || ids.some((x, i) => x !== questionIds[i])) return null;
  if (typeof current !== 'number' || !Number.isInteger(current) || current < 0 || current >= questionIds.length) return null;
  if (!isRecord(answers) || !Object.values(answers).every(validAnswer)) return null;
  if (!isRecord(visited) || !Object.values(visited).every((v) => typeof v === 'boolean')) return null;
  if (!isRecord(marked) || !Object.values(marked).every((v) => typeof v === 'boolean')) return null;
  if (typeof endsAt !== 'number' || !Number.isFinite(endsAt)) return null;
  if (typeof submitted !== 'boolean') return null;

  return data as unknown as ExamState;
}
