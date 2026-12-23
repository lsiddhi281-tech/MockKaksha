import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import StartPanel from '@/components/start/StartPanel';
import { bankStatus } from '@/lib/bankStatus';
import type { Blueprint } from '@/lib/blueprint';
import { loadBlueprint } from '@/lib/blueprintFiles';
import { toPoolQuestion } from '@/lib/builder';
import { loadAllQuestions } from '@/lib/questions';
import { loadSyllabi, subjectNameMap } from '@/lib/syllabus';

export default function MockPage({ params }: { params: Promise<{ branch: string }> }) {
  return (
    <Suspense fallback={<p className="p-6">Loading…</p>}>
      <MockContent params={params} />
    </Suspense>
  );
}

async function MockContent({ params }: { params: Promise<{ branch: string }> }) {
  const { branch } = await params;
  let blueprint: Blueprint;
  try {
    blueprint = loadBlueprint(`${branch}-full`); // only plain lowercase names are accepted
  } catch {
    notFound();
  }
  const syllabi = loadSyllabi();
  const pool = loadAllQuestions().map(toPoolQuestion);
  const { missing } = bankStatus(blueprint, pool);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm underline">
        ← Home
      </Link>
      <StartPanel
        plan={{ kind: 'mock', title: `${syllabi[blueprint.branch].name}: full mock`, branch: blueprint.branch, blueprint, missing }}
        pool={pool}
        subjectNames={subjectNameMap(syllabi)}
      />
    </main>
  );
}