import type { StorageLike } from './attempts';

// "Report an error" on a question. Saved in the browser for now; Day 12 sends them to the database.

export interface ErrorReport {
  questionId: string;
  message: string;
  at: number;
}

export const REPORTS_KEY = 'mockkaksha:reports';
export const MAX_REPORTS = 200;
export const MAX_MESSAGE = 1000;

export function parseReports(raw: string | null): ErrorReport[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (r): r is ErrorReport =>
        typeof r === 'object' && r !== null &&
        typeof (r as ErrorReport).questionId === 'string' &&
        typeof (r as ErrorReport).message === 'string' &&
        typeof (r as ErrorReport).at === 'number',
    );
  } catch {
    return [];
  }
}

// Returns false if the message is empty or the browser would not save it.
export function addReport(storage: StorageLike, questionId: string, message: string, now: number): boolean {
  const text = message.trim().slice(0, MAX_MESSAGE);
  if (text === '' || questionId === '') return false;
  try {
    const all = parseReports(storage.getItem(REPORTS_KEY));
    all.push({ questionId, message: text, at: now });
    storage.setItem(REPORTS_KEY, JSON.stringify(all.slice(-MAX_REPORTS)));
    return true;
  } catch {
    return false;
  }
}
