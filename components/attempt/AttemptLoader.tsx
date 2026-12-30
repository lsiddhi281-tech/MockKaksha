'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import ExamScreen from '@/components/exam/ExamScreen';
import ServerExamProvider from '@/components/exam/ServerExamProvider';
import type { ExamState } from '@/components/exam/examState';
import type { AttemptViewResponse } from '@/lib/apiTypes';
import { apiGet } from '@/lib/client/api';
import { snapshotToState } from '@/lib/snapshot';
import ReviewLoader from './ReviewLoader';
import SubmittedView from './SubmittedView';

type InProgress = Extract<AttemptViewResponse, { status: 'in_progress' }>;
type Load =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'error' }
  | { kind: 'submitted' }
  | { kind: 'active'; data: InProgress; state: ExamState; offset: number };

function Message({ title, children }: { title: string; children: string }) {
  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-xl font-bold">{title}</h1>
      <p>{children}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded border px-4 font-semibold">
          Your tests
        </Link>
        <Link href="/practice" className="inline-flex min-h-11 items-center rounded bg-blue-700 px-4 font-semibold text-white">
          Start a new test
        </Link>
      </div>
    </main>
  );
}

// Opens a test from the server and shows either the exam, or (if it is over) the result.
export default function AttemptLoader({
  subjectNames,
  topicNames,
  paperNames,
}: {
  subjectNames: Record<string, string>;
  topicNames: Record<string, string>;
  paperNames: Record<'CS' | 'DA', string>;
}) {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      const res = await apiGet<AttemptViewResponse>(`/api/attempts/${id}`, ctrl.signal);
      if (ctrl.signal.aborted) return;
      if (res.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/attempt/${id}`)}`);
        return;
      }
      if (res.status === 404) return setLoad({ kind: 'missing' });
      if (!res.ok || !res.data) return setLoad({ kind: 'error' });
      const data = res.data;
      if (data.status === 'submitted') return setLoad({ kind: 'submitted' });
      const state = snapshotToState(
        { attemptId: data.attempt.id, questionIds: data.attempt.questionIds, endsAt: data.attempt.endsAt },
        data.snapshot,
      );
      setLoad({ kind: 'active', data, state, offset: data.serverNow - Date.now() }); // how far this device's clock is from the server's
    })();
    return () => ctrl.abort();
  }, [id, router]);

  const names = { subjectNames, topicNames, paperNames };
  if (load.kind === 'loading') return <p className="p-6">Loading your test…</p>;
  if (load.kind === 'missing') return <Message title="We could not find this test">It may belong to a different account, or the link may be wrong.</Message>;
  if (load.kind === 'error') return <Message title="Something went wrong">We could not load this test. Check your connection and try again.</Message>;
  if (load.kind === 'submitted') return <ReviewLoader attemptId={id} {...names} />;

  return (
    <ServerExamProvider key={id} initialState={load.state} clockOffset={load.offset}>
      <ExamScreen
        questions={load.data.questions}
        subjectNames={subjectNames}
        paperName={paperNames[load.data.attempt.branch]}
        resultSlot={<SubmittedView attemptId={id} {...names} />}
      />
    </ServerExamProvider>
  );
}
