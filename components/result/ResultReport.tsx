'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { formatDuration, formatMarks, formatPercent } from '@/lib/format';
import { practiceToQuery } from '@/lib/practiceParams';
import { buildResult, type Group } from '@/lib/result';
import type { Question } from '@/lib/schema';
import type { Answer } from '@/lib/scoring';
import ReviewList from './ReviewList';

const TYPE_NAME: Record<string, string> = { MCQ: 'Multiple choice (MCQ)', MSQ: 'Multiple select (MSQ)', NAT: 'Numerical answer (NAT)' };
const LEVEL_NAME: Record<string, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

function Bar({ label, marks, max }: { label: string; marks: number; max: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (marks / max) * 100)) : 0;
  return (
    <div className="mb-3">
      <div className="mb-1 flex justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="font-semibold">
          {formatMarks(marks)} / {formatMarks(max)}
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded bg-gray-300" role="img" aria-label={`${label}: ${formatMarks(marks)} out of ${formatMarks(max)} marks`}>
        <div className="h-full bg-blue-700" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function AccuracyTable({ title, groups, name }: { title: string; groups: Group[]; name: (key: string) => string }) {
  const th = 'px-2 py-1 text-right';
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="mb-1 text-left font-semibold">{title}</caption>
        <thead>
          <tr className="border-b">
            <th className="px-2 py-1 text-left">Group</th>
            <th className={th}>Questions</th>
            <th className={th}>Attempted</th>
            <th className={th}>Correct</th>
            <th className={th}>Accuracy</th>
            <th className={th}>Marks</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr key={g.key} className="border-b">
              <td className="px-2 py-1">{name(g.key)}</td>
              <td className={th}>{g.questions}</td>
              <td className={th}>{g.attempted}</td>
              <td className={th}>{g.correct}</td>
              <td className={th}>{formatPercent(g.accuracy)}</td>
              <td className={th}>
                {formatMarks(g.marks)} / {formatMarks(g.maxMarks)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// The full report shown after a test is submitted.
export default function ResultReport({
  questions,
  answers,
  marked,
  timeSpent,
  subjectNames,
  topicNames,
  paperName,
  branch,
  onReport,
}: {
  questions: Question[];
  answers: Record<string, Answer>;
  marked: Record<string, boolean>;
  timeSpent: Record<string, number>;
  subjectNames: Record<string, string>;
  topicNames: Record<string, string>;
  paperName: string;
  branch: 'CS' | 'DA';
  onReport?: (questionId: string, message: string) => Promise<boolean>;
}) {
  const r = useMemo(() => buildResult({ questions, answers, marked, timeSpent }), [questions, answers, marked, timeSpent]);
  const subjectName = (k: string) => subjectNames[k] ?? k;
  const sectionName = (k: string) => (k === 'ga' ? 'General Aptitude' : paperName);
  const th = 'px-2 py-1 text-right';

  // The subject that took the most time for each mark available
  const timed = r.bySubject.filter((g) => g.timeMs > 0 && g.msPerMark !== null);
  const slowest = timed.length > 0 ? timed.reduce((a, b) => ((b.msPerMark ?? 0) > (a.msPerMark ?? 0) ? b : a)).key : null;

  const practiceLink = (subjects: string[], topics: string[], count: number) =>
    `/practice/start?${practiceToQuery({ branch, subjects, topics, difficulty: 'any', types: [], count })}`;
  const allWeakLink = practiceLink(
    [...new Set(r.weakTopics.map((w) => w.subject))],
    r.weakTopics.map((w) => w.topic),
    20,
  );

  const stat = 'rounded border p-3';
  return (
    <div className="mx-auto max-w-4xl space-y-10 p-4 md:p-6">
      <header className="space-y-4">
        <p role="status" className="rounded bg-blue-100 p-2 text-sm text-blue-950">
          Your test has been submitted. Answers are locked.
        </p>
        <h1 className="text-2xl font-bold">Your result</h1>
        <p className="text-5xl font-bold">
          {formatMarks(r.marks)} <span className="text-xl font-normal opacity-70">/ {formatMarks(r.maxMarks)}</span>
        </p>
        <p className="opacity-80">{r.percent}% of the marks</p>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div className={stat}>
            <dt className="opacity-70">Correct</dt>
            <dd className="text-lg font-semibold">{r.counts.correct}</dd>
          </div>
          <div className={stat}>
            <dt className="opacity-70">Wrong</dt>
            <dd className="text-lg font-semibold">{r.counts.wrong}</dd>
          </div>
          <div className={stat}>
            <dt className="opacity-70">Not attempted</dt>
            <dd className="text-lg font-semibold">{r.counts.unattempted}</dd>
          </div>
          <div className={stat}>
            <dt className="opacity-70">Lost to negative marking</dt>
            <dd className="text-lg font-semibold">{formatMarks(r.negativeMarks)} marks</dd>
          </div>
          <div className={stat}>
            <dt className="opacity-70">Accuracy</dt>
            <dd className="text-lg font-semibold">{formatPercent(r.accuracy)}</dd>
          </div>
          <div className={stat}>
            <dt className="opacity-70">Time on questions</dt>
            <dd className="text-lg font-semibold">{r.totalTimeMs > 0 ? formatDuration(r.totalTimeMs) : 'not recorded'}</dd>
          </div>
        </dl>
      </header>

      <section aria-labelledby="marks-title">
        <h2 id="marks-title" className="mb-3 text-lg font-bold">
          Marks by section and subject
        </h2>
        {r.bySection.map((g) => (
          <Bar key={g.key} label={sectionName(g.key)} marks={g.marks} max={g.maxMarks} />
        ))}
        <div className="my-4 border-t" />
        {r.bySubject.map((g) => (
          <Bar key={g.key} label={subjectName(g.key)} marks={g.marks} max={g.maxMarks} />
        ))}
      </section>

      <section aria-labelledby="accuracy-title" className="space-y-6">
        <h2 id="accuracy-title" className="text-lg font-bold">
          Accuracy
        </h2>
        <p className="text-sm opacity-80">
          Accuracy is correct answers divided by answers attempted. A low attempt count with high accuracy means you are being cautious;
          low accuracy means a knowledge gap.
        </p>
        <AccuracyTable title="By question type" groups={r.byType} name={(k) => TYPE_NAME[k] ?? k} />
        <AccuracyTable title="By difficulty" groups={r.byDifficulty} name={(k) => LEVEL_NAME[k] ?? k} />
      </section>

      <section aria-labelledby="time-title">
        <h2 id="time-title" className="mb-3 text-lg font-bold">
          Where your time went
        </h2>
        {r.totalTimeMs === 0 ? (
          <p className="text-sm opacity-80">Time per question was not recorded for this test.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="px-2 py-1 text-left">Subject</th>
                  <th className={th}>Time</th>
                  <th className={th}>Share of time</th>
                  <th className={th}>Marks available</th>
                  <th className={th}>Time per mark</th>
                </tr>
              </thead>
              <tbody>
                {r.bySubject.map((g) => (
                  <tr key={g.key} className="border-b">
                    <td className="px-2 py-1">{subjectName(g.key)}</td>
                    <td className={th}>{formatDuration(g.timeMs)}</td>
                    <td className={th}>{formatPercent(g.timeShare)}</td>
                    <td className={th}>{formatMarks(g.maxMarks)}</td>
                    <td className={`${th} ${g.key === slowest ? 'font-bold' : ''}`}>
                      {g.msPerMark === null ? '–' : formatDuration(g.msPerMark)}
                      {g.key === slowest && ' (slowest)'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="weak-title">
        <h2 id="weak-title" className="mb-3 text-lg font-bold">
          Topics to work on
        </h2>
        {r.weakTopics.length === 0 ? (
          <p className="text-sm opacity-80">No weak topics found. A topic needs at least two questions in the paper to be listed.</p>
        ) : (
          <ul className="space-y-2">
            {r.weakTopics.map((w) => (
              <li key={`${w.subject}-${w.topic}`} className="flex flex-wrap items-center justify-between gap-3 rounded border p-3">
                <div>
                  <p className="font-semibold">{topicNames[w.topic] ?? w.topic}</p>
                  <p className="text-sm opacity-70">
                    {subjectName(w.subject)} · lost {formatMarks(w.marksLost)} of {formatMarks(w.maxMarks)} marks · {w.correct} correct, {w.wrong} wrong,{' '}
                    {w.unattempted} not attempted
                  </p>
                </div>
                <Link href={practiceLink([w.subject], [w.topic], 10)} className="inline-flex min-h-11 items-center rounded border px-4 text-sm font-semibold">
                  Practise this topic
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="review-title">
        <h2 id="review-title" className="mb-3 text-lg font-bold">
          Review your answers
        </h2>
        <ReviewList questions={questions} rows={r.perQuestion} subjectNames={subjectNames} topicNames={topicNames} onReport={onReport} />
      </section>

      <nav aria-label="What next" className="flex flex-wrap gap-3 border-t pt-6">
        <Link href="/" className="inline-flex min-h-11 items-center rounded border px-4 font-semibold">
          Back to home
        </Link>
        <Link href="/practice" className="inline-flex min-h-11 items-center rounded border px-4 font-semibold">
          New practice test
        </Link>
        {r.weakTopics.length > 0 && (
          <Link href={allWeakLink} className="inline-flex min-h-11 items-center rounded bg-blue-700 px-4 font-semibold text-white">
            Practise all weak topics
          </Link>
        )}
      </nav>
    </div>
  );
}
