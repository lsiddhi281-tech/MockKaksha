'use client';

import { useEffect, useState } from 'react';
import type { Question } from '@/lib/schema';
import ExamScreen from './ExamScreen';
import { ExamProvider, useExam } from './ExamProvider';
import { statusOf } from './examState';
import { storageKey } from './persist';

function DemoTools() {
  const { state } = useExam();
  const reset = () => {
    try {
      window.localStorage.removeItem(storageKey('demo'));
    } catch {
      /* nothing to clear */
    }
    window.location.reload();
  };
  return (
    <div className="mx-auto max-w-6xl space-y-3 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={reset} className="min-h-11 rounded border px-4">
          Reset demo attempt
        </button>
        <span className="opacity-70">
          Tip: add ?minutes=1 to the address, then press Reset, to test a 1-minute timer.
        </span>
      </div>
      <details className="rounded border p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Exam state (temporary, for learning)</summary>
        <ul className="my-2">
          {state.questionIds.map((id, i) => (
            <li key={id}>
              {i + 1}. {id}: {statusOf(state, id)}
            </li>
          ))}
        </ul>
        <pre className="overflow-x-auto text-xs">
          {JSON.stringify({ current: state.current, answers: state.answers, marked: state.marked }, null, 2)}
        </pre>
      </details>
    </div>
  );
}

export default function ExamDemo({
  questions,
  subjectNames,
  paperName,
}: {
  questions: Question[];
  subjectNames: Record<string, string>;
  paperName: string;
}) {
  const [endsAt, setEndsAt] = useState<number | null>(null);

  // Read the clock only in the browser, after the page has loaded.
  useEffect(() => {
    const m = Number(new URLSearchParams(window.location.search).get('minutes'));
    const minutes = Number.isFinite(m) && m > 0 ? m : 180;
    setEndsAt(Date.now() + minutes * 60 * 1000);
  }, []);

  if (endsAt === null) return <p className="p-6">Loading exam…</p>;

  return (
    <ExamProvider attemptId="demo" questionIds={questions.map((x) => x.id)} endsAt={endsAt}>
      <ExamScreen questions={questions} subjectNames={subjectNames} paperName={paperName} />
      <DemoTools />
    </ExamProvider>
  );
}
