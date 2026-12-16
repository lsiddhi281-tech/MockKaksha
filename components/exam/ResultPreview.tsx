'use client';

import { useMemo } from 'react';
import type { Question } from '@/lib/schema';
import { scorePaper, summarise, type Answer } from '@/lib/scoring';


import Link from 'next/link';
import { useExam } from './ExamProvider';
import { storageKey } from './persist';


// A temporary result screen. The full report (time per question, weak topics, answer review)
// is built on Days 9 and 10.
export default function ResultPreview({
  questions,
  answers,
  subjectNames,
}: {
  questions: Question[];
  answers: Record<string, Answer>;
  subjectNames: Record<string, string>;
}) {
  const score = useMemo(() => scorePaper(questions, answers), [questions, answers]);
  const groups = useMemo(() => Object.values(summarise(score).bySubject), [score]);
  const th = 'px-2 py-1 text-right';



  const { state } = useExam();
const startNew = () => {
  try {
    window.localStorage.removeItem(storageKey(state.attemptId));
  } catch {
    /* nothing to clear */
  }
  window.location.reload();
};






  return (
    <section aria-labelledby="result-title" className="space-y-4">
      <p role="status" className="rounded bg-blue-100 p-2 text-sm text-blue-950">
        Your test has been submitted. Answers are locked.
      </p>
      <h1 id="result-title" className="text-2xl font-bold">
        Your score
      </h1>
      <p className="text-4xl font-bold">
        {score.marks} <span className="text-lg font-normal opacity-70">/ {score.maxMarks}</span>
      </p>
      <ul className="text-sm">
        <li>Correct: {score.counts.correct}</li>
        <li>Wrong: {score.counts.wrong}</li>
        <li>Not attempted: {score.counts.unattempted}</li>
        <li>Marks lost to negative marking: {score.negativeMarks}</li>
      </ul>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="px-2 py-1 text-left">Subject</th>
              <th className={th}>Marks</th>
              <th className={th}>Correct</th>
              <th className={th}>Wrong</th>
              <th className={th}>Not attempted</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <tr key={g.key} className="border-b">
                <td className="px-2 py-1">{g.key === 'ga' ? 'General Aptitude' : (subjectNames[g.key] ?? g.key)}</td>
                <td className={th}>
                  {g.marks} / {g.maxMarks}
                </td>
                <td className={th}>{g.correct}</td>
                <td className={th}>{g.wrong}</td>
                <td className={th}>{g.unattempted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-3">
  <Link href="/" className="inline-flex min-h-11 items-center rounded border px-4 font-semibold">
    Back to home
  </Link>
  <button type="button" onClick={startNew} className="min-h-11 rounded bg-blue-700 px-4 font-semibold text-white">
    Start a new test
  </button>
</div>
<p className="text-xs opacity-70">Temporary preview. The full report comes on Days 9 and 10.</p>    
</section>
  );
}
