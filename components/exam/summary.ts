import { statusOf, type ExamState } from './examState';
import type { SectionInfo, SectionKey } from './paletteLogic';

export interface SummaryCounts {
  questions: number;
  answered: number; // includes questions that are answered AND marked for review (they are evaluated)
  notAnswered: number;
  marked: number; // marked for review with no answer
  notVisited: number;
}
export interface SummaryRow extends SummaryCounts {
  key: SectionKey;
}

// The table shown in the "Submit your test?" dialog.
export function submitSummary(state: ExamState, sections: SectionInfo[]): { rows: SummaryRow[]; total: SummaryCounts } {
  const total: SummaryCounts = { questions: 0, answered: 0, notAnswered: 0, marked: 0, notVisited: 0 };
  const rows = sections.map((section) => {
    const row: SummaryRow = { key: section.key, questions: 0, answered: 0, notAnswered: 0, marked: 0, notVisited: 0 };
    for (const i of section.indexes) {
      const status = statusOf(state, state.questionIds[i]);
      row.questions++;
      if (status === 'answered' || status === 'answeredMarked') row.answered++;
      else if (status === 'notAnswered') row.notAnswered++;
      else if (status === 'marked') row.marked++;
      else row.notVisited++;
    }
    for (const field of ['questions', 'answered', 'notAnswered', 'marked', 'notVisited'] as const) total[field] += row[field];
    return row;
  });
  return { rows, total };
}
