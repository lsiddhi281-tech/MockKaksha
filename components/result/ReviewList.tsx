'use client';

import { useMemo, useState } from 'react';
import Markdown from '@/components/Markdown';
import { formatDuration, formatMarks, formatNatRange, optionLetter, sourceLabel } from '@/lib/format';
import { addReport } from '@/lib/reports';
import type { QuestionResult } from '@/lib/result';
import type { Question } from '@/lib/schema';

const PAGE = 10; // questions shown at a time, so a 65-question review stays fast on a cheap phone

type Filter = 'all' | 'correct' | 'wrong' | 'unattempted' | 'marked';
const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['correct', 'Correct'],
  ['wrong', 'Wrong'],
  ['unattempted', 'Not attempted'],
  ['marked', 'Marked for review'],
];

// Words and symbols, never colour alone
const STATUS = {
  correct: { symbol: '✓', label: 'Correct', border: 'border-l-green-700', text: 'text-green-800 dark:text-green-400' },
  wrong: { symbol: '✗', label: 'Wrong', border: 'border-l-red-600', text: 'text-red-700 dark:text-red-400' },
  unattempted: { symbol: '–', label: 'Not attempted', border: 'border-l-gray-400', text: 'opacity-80' },
} as const;

type ReportFn = (questionId: string, message: string) => Promise<boolean>;

function ReviewItem({
  q,
  r,
  subjectName,
  topicName,
  onReport,
}: {
  q: Question;
  r: QuestionResult;
  subjectName: string;
  topicName: string;
  onReport?: ReportFn;
}) {
  const st = STATUS[r.status];
  const mine = Array.isArray(r.yourAnswer) ? r.yourAnswer : [];
  const [reporting, setReporting] = useState(false);
  const [text, setText] = useState('');
  const [sent, setSent] = useState<'idle' | 'ok' | 'fail'>('idle');

  const submitReport = async () => {
    let ok = false;
    try {
      ok = onReport ? await onReport(q.id, text) : addReport(window.localStorage, q.id, text, Date.now());
    } catch {
      ok = false;
    }
    setSent(ok ? 'ok' : 'fail');
    if (ok) {
      setReporting(false);
      setText('');
    }
  };

  return (
    <li className={`list-none rounded border border-l-4 p-4 ${st.border}`}>
      <p className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <strong>Question {r.number}</strong>
        <span className={`font-semibold ${st.text}`}>
          {st.symbol} {st.label}
        </span>
        <span>
          {formatMarks(r.scored)} of {r.marks} mark{r.marks > 1 ? 's' : ''}
        </span>
        <span className="opacity-70">
          {subjectName} · {topicName}
        </span>
        <span className="opacity-70">Time: {formatDuration(r.timeMs)}</span>
        {r.marked && <span className="opacity-70">Marked for review</span>}
      </p>

      <div className="mb-3">
        <Markdown>{q.text}</Markdown>
      </div>

      {q.options && (
        <ul className="space-y-2">
          {q.options.map((option, i) => {
            const chosen = mine.includes(i);
            const right = q.answer?.includes(i) === true;
            return (
              <li key={i} className={`list-none rounded border p-2 ${right ? 'border-2 border-green-700' : chosen ? 'border-2 border-red-600' : ''}`}>
                <div className="flex gap-2">
                  <span className="font-semibold">{optionLetter(i)}.</span>
                  <div className="[&_p]:m-0">
                    <Markdown>{option}</Markdown>
                  </div>
                </div>
                {(chosen || right) && (
                  <p className="mt-1 text-xs font-semibold">
                    {chosen && 'Your answer'}
                    {chosen && right && ' · '}
                    {right && 'Correct answer'}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {q.type === 'NAT' && q.nat && (
        <p className="text-sm">
          Your answer: <strong>{typeof r.yourAnswer === 'string' && r.yourAnswer.trim() !== '' ? r.yourAnswer : 'not attempted'}</strong> ·
          Correct answer: <strong>{formatNatRange(q.nat)}</strong>
        </p>
      )}
      {r.status === 'unattempted' && q.type !== 'NAT' && <p className="mt-2 text-sm">You did not answer this question.</p>}

      <div className="mt-3 rounded bg-gray-100 p-3 text-sm text-gray-900">
        <p className="mb-1 font-semibold">Explanation</p>
        <Markdown>{q.explanation}</Markdown>
      </div>
      <p className="mt-2 text-xs opacity-70">{sourceLabel(q.source)}</p>

      <div className="mt-3">
        {reporting ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitReport();
            }}
            className="space-y-2"
          >
            <label htmlFor={`report-${q.id}`} className="block text-sm">
              What is wrong with this question?
            </label>
            <textarea
              id={`report-${q.id}`}
              value={text}
              maxLength={1000}
              rows={3}
              onChange={(e) => setText(e.target.value)}
              className="w-full rounded border p-2 text-gray-900"
            />
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={text.trim() === ''} className="min-h-11 rounded bg-blue-700 px-4 text-sm font-semibold text-white disabled:opacity-40">
                Send report
              </button>
              <button type="button" onClick={() => setReporting(false)} className="min-h-11 rounded border px-4 text-sm">
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => {
              setReporting(true);
              setSent('idle');
            }}
            className="min-h-11 rounded border px-4 text-sm"
          >
            Report an error
          </button>
        )}
        {sent === 'ok' && (
          <p role="status" className="mt-2 text-sm">
            Thank you. Your report was saved.
          </p>
        )}
        {sent === 'fail' && (
          <p role="alert" className="mt-2 text-sm">
            Your report could not be saved on this device.
          </p>
        )}
      </div>
    </li>
  );
}

export default function ReviewList({
  questions,
  rows,
  subjectNames,
  topicNames,
  onReport,
}: {
  questions: Question[];
  rows: QuestionResult[];
  subjectNames: Record<string, string>;
  topicNames: Record<string, string>;
  onReport?: ReportFn;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [shown, setShown] = useState(PAGE);
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const counts = useMemo(
    () => ({
      all: rows.length,
      correct: rows.filter((r) => r.status === 'correct').length,
      wrong: rows.filter((r) => r.status === 'wrong').length,
      unattempted: rows.filter((r) => r.status === 'unattempted').length,
      marked: rows.filter((r) => r.marked).length,
    }),
    [rows],
  );
  const visible = rows.filter((r) => (filter === 'all' ? true : filter === 'marked' ? r.marked : r.status === filter));

  return (
    <div>
      <div role="group" aria-label="Filter the questions" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map(([f, label]) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => {
              setFilter(f);
              setShown(PAGE);
            }}
            className={`min-h-11 rounded border px-3 text-sm ${filter === f ? 'bg-blue-700 text-white' : ''}`}
          >
            {label} ({counts[f]})
          </button>
        ))}
      </div>

      {visible.length === 0 && <p>No questions in this group.</p>}

      <ol className="space-y-4">
        {visible.slice(0, shown).map((r) => (
          <ReviewItem
            key={r.id}
            q={byId.get(r.id)!}
            r={r}
            subjectName={subjectNames[r.subject] ?? r.subject}
            topicName={topicNames[r.topic] ?? r.topic}
            onReport={onReport}
          />
        ))}
      </ol>

      {visible.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="mt-4 min-h-11 rounded border px-4 font-semibold">
          Show {Math.min(PAGE, visible.length - shown)} more ({visible.length - shown} left)
        </button>
      )}
    </div>
  );
}
