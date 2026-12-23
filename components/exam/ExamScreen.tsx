'use client';

import { useEffect, useMemo, useState } from 'react';
import ResultReport from '@/components/result/ResultReport';
import type { Question } from '@/lib/schema';
import ActionBar from './ActionBar';
import Calculator from './Calculator';
import { useExam } from './ExamProvider';
import Palette from './Palette';
import QuestionView from './QuestionView';
import SectionTabs from './SectionTabs';
import Sheet from './Sheet';
import SubmitDialog from './SubmitDialog';
import Timer from './Timer';
import { buildSections, sectionLabel, sectionOf } from './paletteLogic';
import { submitSummary } from './summary';
import { formatTime, remainingMs } from './timerLogic';

export default function ExamScreen({
  questions,
  subjectNames,
  paperName,
  topicNames = {},
  branch = 'CS',
}: {
  questions: Question[];
  subjectNames: Record<string, string>;
  paperName: string;
  topicNames?: Record<string, string>;
  branch?: 'CS' | 'DA';
}) {
  const { state, dispatch, saveFailed } = useExam();
  const [submitOpen, setSubmitOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [timeLeft, setTimeLeft] = useState('');
  const sections = useMemo(() => buildSections(questions), [questions]);

  // When the test ends (button or timer), close everything that is open.
  useEffect(() => {
    if (state.submitted) {
      setSubmitOpen(false);
      setPaletteOpen(false);
      setCalcOpen(false);
    }
  }, [state.submitted]);

  if (state.submitted) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <ResultReport
          questions={questions}
          answers={state.answers}
          marked={state.marked}
          timeSpent={state.timeSpent}
          subjectNames={subjectNames}
          topicNames={topicNames}
          paperName={paperName}
          branch={branch}
        />
      </div>
    );
  }

  const q = questions[state.current];
  const active = sections.find((s) => s.key === sectionOf(q)) ?? sections[0];
  const activeName = sectionLabel(active.key, paperName);

  const openSubmit = () => {
    setTimeLeft(formatTime(remainingMs(state.endsAt, Date.now()))); // read the clock on click, never while rendering
    setSubmitOpen(true);
  };
  const { rows, total } = submitSummary(state, sections);
  const toolBtn = 'min-h-11 rounded border px-4 text-sm font-semibold';

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 pb-24 md:p-6 lg:pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTabs sections={sections} activeKey={active.key} paperName={paperName} />
        <div className="flex items-start gap-3">
          <button type="button" className={`${toolBtn} hidden lg:inline-flex lg:items-center`} onClick={() => setCalcOpen((v) => !v)}>
            Calculator
          </button>
          <button
            type="button"
            className={`${toolBtn} hidden bg-blue-700 text-white lg:inline-flex lg:items-center`}
            onClick={openSubmit}
          >
            Submit test
          </button>
          <Timer />
        </div>
      </div>

      {saveFailed && (
        <p role="alert" className="rounded bg-amber-200 p-2 text-sm text-amber-950">
          Progress is not being saved on this device. Please do not close or refresh this page.
        </p>
      )}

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
        <div className="hidden lg:block">
          <Palette indexes={active.indexes} sectionName={activeName} />
        </div>
      </div>

      {/* Phone layout: a bar fixed to the bottom of the screen */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t bg-white p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] text-gray-900 lg:hidden">
        <button type="button" className={`${toolBtn} flex-1`} onClick={() => setPaletteOpen(true)}>
          Palette
        </button>
        <button type="button" className={`${toolBtn} flex-1`} onClick={() => setCalcOpen((v) => !v)}>
          Calculator
        </button>
        <button type="button" className={`${toolBtn} flex-1 bg-blue-700 text-white`} onClick={openSubmit}>
          Submit
        </button>
      </div>

      <Sheet open={paletteOpen} onClose={() => setPaletteOpen(false)} title="Question palette">
        <div
          onClick={(e) => {
            // choosing a question closes the sheet
            if ((e.target as HTMLElement).closest('[data-qi]')) setPaletteOpen(false);
          }}
        >
          <Palette indexes={active.indexes} sectionName={activeName} />
        </div>
      </Sheet>

      <Calculator open={calcOpen} onClose={() => setCalcOpen(false)} />

      <SubmitDialog
        open={submitOpen}
        rows={rows}
        total={total}
        timeLeft={timeLeft}
        paperName={paperName}
        onCancel={() => setSubmitOpen(false)}
        onConfirm={() => dispatch({ type: 'submit', now: Date.now() })}
      />
    </div>
  );
}
