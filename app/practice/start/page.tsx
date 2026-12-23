import Link from 'next/link';
import { Suspense } from 'react';
import StartPanel from '@/components/start/StartPanel';
import { filterPool, toPoolQuestion } from '@/lib/builder';
import { parsePracticeParams, practiceToQuery } from '@/lib/practiceParams';
import { loadAllQuestions } from '@/lib/questions';
import { buildCatalog, loadSyllabi, subjectNameMap } from '@/lib/syllabus';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function PracticeStartPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<p className="p-6">Loading…</p>}>
      <PracticeStartContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PracticeStartContent({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const syllabi = loadSyllabi();
  const names = subjectNameMap(syllabi);
  const state = parsePracticeParams(sp, buildCatalog(syllabi));
  const pool = loadAllQuestions().map(toPoolQuestion);
  const filters = { ...state };
  const available = filterPool(pool, filters).length;

  const what =
    state.subjects.length > 0
      ? state.subjects.map((s) => names[s] ?? s).join(', ')
      : `${syllabi[state.branch].name}, all subjects`;
  const title = `Practice: ${what}${state.difficulty !== 'any' ? ` (${state.difficulty})` : ''}`;

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <Link href={`/practice?${practiceToQuery(state)}`} className="inline-flex min-h-11 items-center text-sm underline">
        ← Change your choices
      </Link>
      <StartPanel plan={{ kind: 'practice', title, filters, available }} pool={pool} subjectNames={names} />
    </main>
  );
}