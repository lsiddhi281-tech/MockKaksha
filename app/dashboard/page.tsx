import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { describeListItem } from '@/lib/dashboardLabels';
import { getUser } from '@/lib/server/auth';
import { createSupabaseRepo } from '@/lib/server/supabaseRepo';

export default function DashboardPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm underline">
        ← Home
      </Link>
      <h1 className="text-2xl font-bold">Your tests</h1>
      <Suspense fallback={<p>Loading your tests…</p>}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}

async function DashboardContent() {
  await connection(); // this part needs a real visitor: it must never run while Next.js prepares pages in advance
  const user = await getUser();
  if (!user) redirect('/login?next=/dashboard');
  const items = await createSupabaseRepo().listAttempts(user.id, 50);
  const now = Date.now();

  if (items.length === 0) {
    return (
      <p>
        You have not taken a test yet.{' '}
        <Link href="/practice" className="underline">
          Start a practice test
        </Link>{' '}
        or take a full mock from the home page.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {items.map((item) => {
        const label = describeListItem(item, now);
        return (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded border p-3">
            <div>
              <p className="font-semibold">{item.title}</p>
              <p className="text-sm opacity-70">
                {new Date(item.startedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {item.questionCount} questions ·{' '}
                {label.detail}
              </p>
            </div>
            <Link href={`/attempt/${item.id}`} className="inline-flex min-h-11 items-center rounded border px-4 text-sm font-semibold">
              {label.action}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
