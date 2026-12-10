'use client';

import { useEffect, useState } from 'react';
import type { Question } from '@/lib/schema';
import ExamScreen from './ExamScreen';
import { ExamProvider, useExam } from './ExamProvider';
import { statusOf } from './examState';

function StateViewer() {
  const { state } = useExam();
  return (
    <details className="mx-auto max-w-6xl rounded border p-3 text-sm">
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
    setEndsAt(Date.now() + 180 * 60 * 1000); // 3 hours from now
  }, []);

  if (endsAt === null) return <p className="p-6">Loading exam…</p>;

  return (
    <ExamProvider attemptId="demo" questionIds={questions.map((x) => x.id)} endsAt={endsAt}>
      <ExamScreen questions={questions} subjectNames={subjectNames} paperName={paperName} />
      <div className="p-4 md:p-6">
        <StateViewer />
      </div>
    </ExamProvider>
  );
}
