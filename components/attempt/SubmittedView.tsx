'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useExam } from '@/components/exam/ExamProvider';
import { submitWithRetry, classifyStatus } from '@/components/exam/syncEngine';
import { apiSend } from '@/lib/client/api';
import { stateToSnapshot } from '@/lib/snapshot';
import ReviewLoader from './ReviewLoader';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Shown after the student presses Submit (or time runs out): sends the final answers to the server,
// then shows the result. If the connection is poor it tries again a few times.
export default function SubmittedView(props: {
  attemptId: string;
  subjectNames: Record<string, string>;
  topicNames: Record<string, string>;
  paperNames: Record<'CS' | 'DA', string>;
}) {
  const { state } = useExam();
  const [phase, setPhase] = useState<'submitting' | 'failed' | 'auth' | 'done'>('submitting');
  const started = useRef(false);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });

  const run = useCallback(async () => {
    setPhase('submitting');
    const outcome = await submitWithRetry(async () => {
      const res = await apiSend('POST', `/api/attempts/${props.attemptId}/submit`, stateToSnapshot(stateRef.current));
      return classifyStatus(res.status);
    }, sleep);
    setPhase(outcome === 'ok' ? 'done' : outcome);
  }, [props.attemptId]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  }, [run]);

  if (phase === 'done') return <ReviewLoader {...props} />;
  if (phase === 'submitting') {
    return (
      <p role="status" className="p-6 text-lg">
        Submitting your test…
      </p>
    );
  }
  return (
    <div className="space-y-3 p-6">
      <p role="alert" className="font-semibold">
        {phase === 'auth' ? 'You were signed out before your test could be submitted.' : 'We could not reach the server to submit your test.'}
      </p>
      <p className="text-sm">Your answers are still on this page. {phase === 'auth' ? 'Log in again in a new tab, then press Try again.' : 'Check your connection, then press Try again.'}</p>
      <div className="flex flex-wrap gap-3">
        {phase === 'auth' && (
          <Link href="/login" target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded border px-4 font-semibold">
            Log in
          </Link>
        )}
        <button type="button" onClick={() => void run()} className="min-h-11 rounded bg-blue-700 px-4 font-semibold text-white">
          Try again
        </button>
      </div>
    </div>
  );
}
