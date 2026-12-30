'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiSend } from '@/lib/client/api';
import type { BankRow } from '@/lib/bankStatus';
import { blueprintTotals, type Blueprint } from '@/lib/blueprint';
import type { PracticeFilters } from '@/lib/builder';

export type StartPlan =
  | { kind: 'mock'; title: string; branch: 'CS' | 'DA'; blueprint: Blueprint; missing: BankRow[] }
  | { kind: 'practice'; title: string; filters: PracticeFilters; available: number };

// The instructions page that comes before every test. The test is only built, and its clock only
// starts, when the student presses Start.
export default function StartPanel({ plan, subjectNames }: { plan: StartPlan; subjectNames: Record<string, string> }) {
  const router = useRouter();
  const [read, setRead] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blocked = plan.kind === 'mock' ? plan.missing.length > 0 : plan.available === 0;
  const totals = plan.kind === 'mock' ? blueprintTotals(plan.blueprint) : null;

  const start = async () => {
    setError(null);
    setStarting(true);
    const body =
      plan.kind === 'mock'
        ? { kind: 'mock', blueprintId: plan.blueprint.id }
        : { kind: 'practice', filters: plan.filters };
    const res = await apiSend<{ id: string }>('POST', '/api/attempts', body);

    if (res.status === 401) {
      // Not logged in: go to the login page, and come back here afterwards.
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    if (res.ok && res.data?.id) {
      router.push(`/attempt/${res.data.id}`);
      return;
    }
    setStarting(false);
    if (res.status === 429) setError('You have started a lot of tests in the last hour. Please wait a little and try again.');
    else if (res.status === 503) setError('This test cannot be built yet: the question bank does not have enough questions for it.');
    else if (res.status === 0) setError('Could not reach the server. Check your internet connection and try again.');
    else setError('Something went wrong while starting the test. Please try again.');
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
          <li>An on-screen scientific calculator is available. Your answers are saved to your account as you go, so you can continue on another device if needed.</li>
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

      <p className="text-sm opacity-80">You need to be logged in to start. If you are not, we will take you to the login page and bring you back here.</p>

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
