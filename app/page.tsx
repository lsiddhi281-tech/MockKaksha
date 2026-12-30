import Link from 'next/link';
import { Suspense } from 'react';
import UserBar from '@/components/home/UserBar';
import { bankStatus } from '@/lib/bankStatus';
import { listBlueprints } from '@/lib/blueprintFiles';
import { toPoolQuestion } from '@/lib/builder';
import { loadAllQuestions } from '@/lib/questions';
import { loadSyllabi } from '@/lib/syllabus';

export default function Home() {
  const pool = loadAllQuestions().map(toPoolQuestion);
  const syllabi = loadSyllabi();
  const mocks = listBlueprints().map((bp) => ({
    slug: bp.id.replace(/-full$/, ''),
    name: syllabi[bp.branch].name,
    ready: bankStatus(bp, pool).ready,
  }));

  return (
    <main className="mx-auto max-w-3xl p-4 md:p-6">
      <h1 className="text-3xl font-bold">MockKaksha</h1>
      <p className="mt-1 opacity-80">GATE mock tests that feel like the real exam.</p>
      <div className="mt-3 min-h-11">
        <Suspense fallback={null}>
          <UserBar />
        </Suspense>
      </div>

      <section aria-labelledby="mocks-title">
        <h2 id="mocks-title" className="mb-3 text-lg font-bold">
          Full-length mock tests
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {mocks.map((m) => (
            <li key={m.slug} className="flex flex-col justify-between rounded border p-4">
              <div>
                <p className="font-semibold">{m.name}</p>
                <p className="text-sm opacity-70">65 questions · 100 marks · 3 hours</p>
                {!m.ready && <p className="mt-1 text-sm text-amber-700">Question bank still being built</p>}
              </div>
              <Link
                href={`/mock/${m.slug}`}
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded bg-blue-700 px-4 font-semibold text-white"
              >
                Take a full mock
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="practice-title" className="mt-8 rounded border p-4">
        <h2 id="practice-title" className="font-bold">
          Practice by subject, topic or level
        </h2>
        <p className="mb-3 text-sm opacity-70">Choose what to practise, how hard, and how many questions.</p>
        <Link href="/practice" className="inline-flex min-h-11 items-center rounded border px-4 font-semibold">
          Build a practice test
        </Link>
      </section>

    </main>
  );
}
