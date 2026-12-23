'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import ExamScreen from '@/components/exam/ExamScreen';
import { ExamProvider } from '@/components/exam/ExamProvider';
import { loadMeta, type AttemptMeta } from '@/lib/attempts';
import type { Question } from '@/lib/schema';

type Load =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'changed' }
  | { kind: 'ready'; meta: AttemptMeta; questions: Question[] };

function Message({ title, children }: { title: string; children: string }) {
  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-xl font-bold">{title}</h1>
      <p>{children}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-11 items-center rounded border px-4 font-semibold">
          Back to home
        </Link>
        <Link href="/practice" className="inline-flex min-h-11 items-center rounded bg-blue-700 px-4 font-semibold text-white">
          Start a new test
        </Link>
      </div>
    </main>
  );
}

// Opens a started test: finds its saved record in this browser, looks up its questions,
// and hands everything to the exam screen. Runs in the browser only.
export default function AttemptLoader({
  questions,
  subjectNames,
  topicNames,
  paperNames,
}: {
  questions: Question[];
  subjectNames: Record<string, string>;
  topicNames: Record<string, string>;
  paperNames: Record<'CS' | 'DA', string>;
}) {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });

  useEffect(() => {
    let meta: AttemptMeta | null = null;
    try {
      meta = id ? loadMeta(window.localStorage, id) : null;
    } catch {
      meta = null;
    }
    if (!meta) {
      setLoad({ kind: 'missing' });
      return;
    }
    const byId = new Map(questions.map((q) => [q.id, q]));
    const found = meta.questionIds.map((qid) => byId.get(qid));
    if (found.some((q) => q === undefined)) {
      setLoad({ kind: 'changed' });
      return;
    }
    setLoad({ kind: 'ready', meta, questions: found as Question[] });
  }, [id, questions]);

  if (load.kind === 'loading') return <p className="p-6">Loading your test…</p>;
  if (load.kind === 'missing') {
    return (
      <Message title="We could not find this test">
        Tests are saved in the browser where you started them, so a test cannot be opened on a different device or after the browser data was cleared.
      </Message>
    );
  }
  if (load.kind === 'changed') {
    return (
      <Message title="This test is no longer available">
        It uses questions that have since been changed or removed from the question bank.
      </Message>
    );
  }

  const { meta } = load;
  return (
    <ExamProvider key={meta.id} attemptId={meta.id} questionIds={meta.questionIds} endsAt={meta.endsAt}>
      <ExamScreen
        questions={load.questions}
        subjectNames={subjectNames}
        topicNames={topicNames}
        paperName={paperNames[meta.branch]}
        branch={meta.branch}
      />
    </ExamProvider>
  );
}
