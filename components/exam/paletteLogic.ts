import { statusOf, type ExamState, type PaletteStatus } from './examState';

// A paper has up to two sections, as in the real GATE: General Aptitude and the subject paper.
export type SectionKey = 'ga' | 'subject';

export const sectionOf = (q: { branch: string }): SectionKey => (q.branch === 'GA' ? 'ga' : 'subject');

export const sectionLabel = (key: SectionKey, paperName: string): string =>
  key === 'ga' ? 'General Aptitude' : paperName;

export interface SectionInfo {
  key: SectionKey;
  indexes: number[]; // positions of this section's questions in the paper
}

// Groups question positions by section. Sections with no questions are left out.
export function buildSections(questions: { branch: string }[]): SectionInfo[] {
  const ga: number[] = [];
  const subject: number[] = [];
  questions.forEach((q, i) => (sectionOf(q) === 'ga' ? ga : subject).push(i));
  const out: SectionInfo[] = [];
  if (ga.length > 0) out.push({ key: 'ga', indexes: ga });
  if (subject.length > 0) out.push({ key: 'subject', indexes: subject });
  return out;
}

// Counts each palette status over the given question positions, in one pass.
export function countStatuses(state: ExamState, indexes: number[]): Record<PaletteStatus, number> {
  const counts: Record<PaletteStatus, number> = {
    notVisited: 0,
    notAnswered: 0,
    answered: 0,
    marked: 0,
    answeredMarked: 0,
  };
  for (const i of indexes) counts[statusOf(state, state.questionIds[i])]++;
  return counts;
}
