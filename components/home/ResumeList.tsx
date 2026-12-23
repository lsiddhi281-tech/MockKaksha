'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { summariseAttempts, type AttemptSummary } from '@/lib/attempts';
import { formatTime } from '@/components/exam/timerLogic';

// Shows the student's recent tests on the home page: resume the running one, open finished results.
// The list is read in an effect, because browser storage does not exist while the page is being built.
export default function ResumeList() {
  const [items, setItems] = useState<AttemptSummary[] | null>(null);

  useEffect(() => {
    try {
      setItems(summariseAttempts(window.localStorage, Date.now()).slice(0, 5));
    } catch {
      setItems([]);
    }
  }, []);

  if (items === null || items.length === 0) return null;

  return (
    <section aria-labelledby="recent-title" className="mt-10">
      <h2 id="recent-title" className="mb-3 text-lg font-bold">
        Your recent tests
      </h2>
      <ul className="space-y-2">
        {items.map(({ meta, status, msLeft }) => (
          <li key={meta.id} className="flex flex-wrap items-center justify-between gap-3 rounded border p-3">
            <div>
              <p className="font-semibold">{meta.title}</p>
              <p className="text-sm opacity-70">
                {meta.questionIds.length} questions ·{' '}
                {status === 'running' && `${formatTime(msLeft)} left`}
                {status === 'timeUp' && 'time is up'}
                {status === 'submitted' && 'finished'}
              </p>
            </div>
            <Link href={`/attempt/${meta.id}`} className="inline-flex min-h-11 items-center rounded border px-4 text-sm font-semibold">
              {status === 'running' ? 'Resume' : 'View result'}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
