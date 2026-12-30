'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import ResultReport from '@/components/result/ResultReport';
import type { ReviewResponse } from '@/lib/apiTypes';
import { apiGet, apiSend } from '@/lib/client/api';

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; data: ReviewResponse };

// Loads a finished test (with answers and explanations) and shows the full report.
export default function ReviewLoader({
  attemptId,
  subjectNames,
  topicNames,
  paperNames,
}: {
  attemptId: string;
  subjectNames: Record<string, string>;
  topicNames: Record<string, string>;
  paperNames: Record<'CS' | 'DA', string>;
}) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      const res = await apiGet<ReviewResponse>(`/api/attempts/${attemptId}/result`, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setLoad(res.ok && res.data ? { kind: 'ready', data: res.data } : { kind: 'error' });
    })();
    return () => ctrl.abort();
  }, [attemptId, tries]);

  const report = useCallback(
    async (questionId: string, message: string) => {
      const res = await apiSend('POST', '/api/reports', { attemptId, questionId, message });
      return res.ok;
    },
    [attemptId],
  );

  if (load.kind === 'loading') return <p className="p-6">Loading your result…</p>;
  if (load.kind === 'error') {
    return (
      <div className="space-y-3 p-6">
        <p role="alert">We could not load your result.</p>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => { setLoad({ kind: 'loading' }); setTries((n) => n + 1); }} className="min-h-11 rounded bg-blue-700 px-4 font-semibold text-white">
            Try again
          </button>
          <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded border px-4 font-semibold">
            Your tests
          </Link>
        </div>
      </div>
    );
  }
  const d = load.data;
  return (
    <ResultReport
      questions={d.questions}
      answers={d.answers}
      marked={d.marked}
      timeSpent={d.timeSpent}
      subjectNames={subjectNames}
      topicNames={topicNames}
      paperName={paperNames[d.branch]}
      branch={d.branch}
      onReport={report}
    />
  );
}
