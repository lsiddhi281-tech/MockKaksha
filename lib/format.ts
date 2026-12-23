import type { Question } from './schema';

// Small text helpers for the result page. Pure functions, easy to test.

// 4500000 -> "1 h 15 min", 90000 -> "1 min 30 s", 42000 -> "42 s"
export function formatDuration(ms: number): string {
  const total = Math.round(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${m} min`;
  if (m > 0) return s > 0 ? `${m} min ${s} s` : `${m} min`;
  return `${s} s`;
}

export const formatPercent = (x: number | null): string => (x === null ? '–' : `${Math.round(x * 100)}%`);

// Up to two decimals, no trailing zeros: 3.5 -> "3.5", 33.333 -> "33.33", -0.33 -> "-0.33"
export const formatMarks = (n: number): string => String(Math.round(n * 100) / 100);

export const optionLetter = (i: number): string => String.fromCharCode(65 + i);

export function formatNatRange(nat: { min: number; max: number }): string {
  return nat.min === nat.max ? String(nat.min) : `${nat.min} to ${nat.max}`;
}

export function sourceLabel(source: Question['source']): string {
  return source.kind === 'PYQ' ? `GATE ${source.year}${source.set ? ` Set ${source.set}` : ''}` : 'AI-generated practice question';
}
