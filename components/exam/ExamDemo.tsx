'use client';

import { useEffect, useState } from 'react';
import type { Question } from '@/lib/schema';
import { ExamProvider, useExam } from './ExamProvider';
import { statusOf } from './examState';
import QuestionView from './QuestionView';

function DemoBody({ questions, subjectNames }: { questions: Question[]; subjectNames: Record<string, string> }) {
  const { state, dispatch } = useExam();
  const q = questions[state.current];
  const btn = 'rounded border px-3 py-2 text-sm disabled:opacity-40';

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-6">
      <h1 className="text-xl font-bold">Day 3 demo: question view and exam state</h1>

      <QuestionView
        question={q}
        number={state.current + 1}
        total={questions.length}
        sectionName={subjectNames[q.subject] ?? q.subject}
      />

      <div className="flex flex-wrap gap-2">
        <button className={btn} disabled={state.current === 0} onClick={() => dispatch({ type: 'goto', index: state.current - 1 })}>
          Previous
        </button>
        <button
          className={btn}
          disabled={state.current === questions.length - 1}
          onClick={() => dispatch({ type: 'goto', index: state.current + 1 })}
        >
          Next
        </button>
        <button className={btn} onClick={() => dispatch({ type: 'clear', id: q.id })}>
          Clear response
        </button>
        <button className={btn} onClick={() => dispatch({ type: 'mark', id: q.id, value: !state.marked[q.id] })}>
          {state.marked[q.id] ? 'Unmark review' : 'Mark for review'}
        </button>
      </div>

      <details open className="rounded border p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Exam state (temporary, for learning)</summary>
        <p className="mt-2 font-semibold">Status of each question</p>
        <ul className="mb-3">
          {state.questionIds.map((id, i) => (
            <li key={id}>
              {i + 1}. {id}: {statusOf(state, id)}
            </li>
          ))}
        </ul>
        <pre className="overflow-x-auto text-xs">
          {JSON.stringify({ current: state.current, answers: state.answers, visited: state.visited, marked: state.marked }, null, 2)}
        </pre>
      </details>
    </div>
  );
}

export default function ExamDemo({ questions, subjectNames }: { questions: Question[]; subjectNames: Record<string, string> }) {
  const [endsAt, setEndsAt] = useState<number | null>(null);

  // Read the clock only in the browser, after the page has loaded.
  useEffect(() => {
    setEndsAt(Date.now() + 180 * 60 * 1000); // 3 hours from now
  }, []);

  if (endsAt === null) return <p className="p-6">Loading exam…</p>;

  return (
    <ExamProvider attemptId="demo" questionIds={questions.map((x) => x.id)} endsAt={endsAt}>
      <DemoBody questions={questions} subjectNames={subjectNames} />
    </ExamProvider>
  );
}