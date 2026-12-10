'use client';

import { useMemo } from 'react';
import type { Question } from '@/lib/schema';
import ActionBar from './ActionBar';
import { useExam } from './ExamProvider';
import Palette from './Palette';
import QuestionView from './QuestionView';
import SectionTabs from './SectionTabs';
import { buildSections, sectionLabel, sectionOf } from './paletteLogic';

export default function ExamScreen({
  questions,
  subjectNames,
  paperName,
}: {
  questions: Question[];
  subjectNames: Record<string, string>;
  paperName: string;
}) {
  const { state } = useExam();
  const sections = useMemo(() => buildSections(questions), [questions]);
  const q = questions[state.current];
  const active = sections.find((s) => s.key === sectionOf(q)) ?? sections[0];

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 md:p-6">
      <SectionTabs sections={sections} activeKey={active.key} paperName={paperName} />
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          <QuestionView
            question={q}
            number={state.current + 1}
            total={questions.length}
            sectionName={subjectNames[q.subject] ?? q.subject}
          />
          <ActionBar total={questions.length} />
        </div>
        <Palette indexes={active.indexes} sectionName={sectionLabel(active.key, paperName)} />
      </div>
    </div>
  );
}
