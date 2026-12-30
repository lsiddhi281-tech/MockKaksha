import type { PracticeFilters } from './builder';

// The name shown for a practice test, for example "Practice: Operating System (hard)".
export function practiceTitle(f: Pick<PracticeFilters, 'subjects' | 'difficulty'>, subjectNames: Record<string, string>, branchName: string): string {
  const what = f.subjects && f.subjects.length > 0 ? f.subjects.map((s) => subjectNames[s] ?? s).join(', ') : `${branchName}, all subjects`;
  return `Practice: ${what}${f.difficulty && f.difficulty !== 'any' ? ` (${f.difficulty})` : ''}`;
}
