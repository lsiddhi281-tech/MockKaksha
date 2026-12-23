import Link from 'next/link';
import { Suspense } from 'react';
import PracticeForm from '@/components/practice/PracticeForm';
import { toPoolQuestion } from '@/lib/builder';
import { parsePracticeParams } from '@/lib/practiceParams';
import { loadAllQuestions } from '@/lib/questions';
import { buildCatalog, loadSyllabi } from '@/lib/syllabus';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function PracticePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm underline">
        ← Home
      </Link>
      <h1 className="text-2xl font-bold">Practice test</h1>
      <Suspense fallback={<p>Loading the form…</p>}>
        <PracticeContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function PracticeContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const syllabi = loadSyllabi();
  const initial = parsePracticeParams(sp, buildCatalog(syllabi));
  const pool = loadAllQuestions().map(toPoolQuestion);
  return <PracticeForm syllabi={syllabi} pool={pool} initial={initial} />;
}