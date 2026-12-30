import { Suspense } from 'react';
import AttemptLoader from '@/components/attempt/AttemptLoader';
import { loadSyllabi, subjectNameMap, topicNameMap } from '@/lib/syllabus';

// The test page. It only carries names; the questions come from the server after login,
// so answer keys never travel to the browser while a test is running.
export default function AttemptPage() {
  const syllabi = loadSyllabi();
  return (
    <Suspense fallback={<p className="p-6">Loading your test…</p>}>
      <AttemptLoader
        subjectNames={subjectNameMap(syllabi)}
        topicNames={topicNameMap(syllabi)}
        paperNames={{ CS: syllabi.CS.name, DA: syllabi.DA.name }}
      />
    </Suspense>
  );
}
