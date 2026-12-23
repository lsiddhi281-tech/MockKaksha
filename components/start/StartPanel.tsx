'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { buildMeta, collectSeen, listMetas, newAttemptId, saveMeta } from '@/lib/attempts';
import type { BankRow } from '@/lib/bankStatus';
import { blueprintTotals, type Blueprint } from '@/lib/blueprint';
import { buildMock, buildPractice, durationMinutes, type PoolQuestion, type PracticeFilters } from '@/lib/builder';
import { newSeed } from '@/lib/rng';

export type StartPlan =
  | { kind: 'mock'; title: string; branch: 'CS' | 'DA'; blueprint: Blueprint; missing: BankRow[] }
  | { kind: 'practice'; title: string; filters: PracticeFilters; available: number };

// The instructions page that comes before every test. The test is only built, and its clock only
// starts, when the student presses Start.
export default function StartPanel({
  plan,
  pool,
  subjectNames,
}: {
  plan: StartPlan;
  pool: PoolQuestion[];
  subjectNames: Record<string, string>;
}) {
  const router = useRouter();
  const [read, setRead] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blocked = plan.kind === 'mock' ? plan.missing.length > 0 : plan.available === 0;
  const totals = plan.kind === 'mock' ? blueprintTotals(plan.blueprint) : null;

  const start = () => {
    setError(null);
    setStarting(true);
    try {
      const seed = newSeed();
      const id = newAttemptId();
      const now = Date.now();
      const seen = collectSeen(listMetas(window.localStorage));
      const result =
        plan.kind === 'mock'
          ? buildMock(plan.blueprint, pool, seed, { seen })
          : buildPractice(plan.filters, pool, seed, seen);

      if (result.questionIds.length === 0 || (plan.kind === 'mock' && result.warnings.length > 0)) {
        setError('This test could not be built from the current question bank. Please try again later.');
        setStarting(false);
        return;
      }

      const byId = new Map(pool.map((q) => [q.id, q]));
      const minutes =
        plan.kind === 'mock'
          ? plan.blueprint.durationMinutes
          : durationMinutes(result.questionIds.map((qid) => byId.get(qid)!));

      const meta = buildMeta({
        id,
        now,
        mode: plan.kind,
        title: plan.title,
        branch: plan.kind === 'mock' ? plan.branch : plan.filters.branch,
        blueprintId: plan.kind === 'mock' ? plan.blueprint.id : null,
        seed,
        questionIds: result.questionIds,
        durationMinutes: minutes,
        warnings: result.warnings,
      });
      if (!saveMeta(window.localStorage, meta)) {
        setError('This browser would not let us save your test. Turn off private browsing and try again.');
        setStarting(false);
        return;
      }
      router.push(`/attempt/${id}`);
    } catch {
      setError('Something went wrong while starting the test. Please try again.');
      setStarting(false);
    }
  };

  return (
    <section aria-labelledby="start-title" className="space-y-5">
      <h1 id="start-title" className="text-2xl font-bold">
        {plan.title}
      </h1>

      {totals ? (
        <p className="text-lg">
          {totals.questions} questions · {totals.marks} marks · {plan.kind === 'mock' && plan.blueprint.durationMinutes} minutes
        </p>
      ) : (
        <p className="text-lg">
          Up to {plan.kind === 'practice' ? Math.min(plan.filters.count, plan.available) : 0} questions. Time allowed: 1.8 minutes
          for every mark.
        </p>
      )}

      {plan.kind === 'mock' && plan.missing.length > 0 && (
        <div role="alert" className="rounded border border-amber-600 bg-amber-100 p-4 text-amber-950">
          <p className="mb-2 font-semibold">This mock cannot be built yet: the question bank is missing some questions.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-amber-600">
                  <th className="px-2 py-1 text-left">Subject</th>
                  <th className="px-2 py-1 text-right">Marks</th>
                  <th className="px-2 py-1 text-right">Needed</th>
                  <th className="px-2 py-1 text-right">Available</th>
                </tr>
              </thead>
              <tbody>
                {plan.missing.map((r) => (
                  <tr key={`${r.subject}-${r.marks}`}>
                    <td className="px-2 py-1">{subjectNames[r.subject] ?? r.subject}</td>
                    <td className="px-2 py-1 text-right">{r.marks}</td>
                    <td className="px-2 py-1 text-right">{r.needed}</td>
                    <td className="px-2 py-1 text-right">{r.available}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="rounded border p-4">
        <h2 className="mb-2 font-semibold">Please read before you start</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>The countdown timer starts when you press Start. When it reaches zero the test is submitted automatically.</li>
          <li>
            <strong>Multiple choice (MCQ):</strong> one correct option. A wrong answer loses 1/3 mark in a 1-mark question and 2/3 mark in a
            2-mark question.
          </li>
          <li>
            <strong>Multiple select (MSQ):</strong> one or more correct options. You must choose all of them to get the marks. There is no
            negative marking and no partial marking.
          </li>
          <li>
            <strong>Numerical answer (NAT):</strong> type the number with the on-screen keypad, to the decimal places the question asks.
            There is no negative marking.
          </li>
          <li>An unanswered question scores zero.</li>
          <li>
            The question palette uses: grey square = not visited, red square = not answered, green square = answered, purple circle =
            marked for review, purple circle with a tick = answered and marked for review.
          </li>
          <li>An on-screen scientific calculator is available. Your answers are saved on this device as you go.</li>
        </ul>
      </div>

      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-1" checked={read} onChange={(e) => setRead(e.target.checked)} />
        <span>I have read the instructions.</span>
      </label>

      {error && (
        <p role="alert" className="rounded bg-red-100 p-3 text-red-950">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={start}
        disabled={!read || blocked || starting}
        className="min-h-11 rounded bg-blue-700 px-6 font-semibold text-white disabled:opacity-40"
      >
        {starting ? 'Starting…' : 'Start test'}
      </button>
    </section>
  );
}
