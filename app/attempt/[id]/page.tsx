import { Suspense } from 'react';
import AttemptLoader from '@/components/attempt/AttemptLoader';
import { loadAllQuestions } from '@/lib/questions';
import { loadSyllabi, subjectNameMap, topicNameMap } from '@/lib/syllabus';

// The test itself. Which questions it has is stored in the student's browser, so the page opens
// the right ones from the question bank. (Day 11 moves this to the server so answers stay hidden.)
export default function AttemptPage() {
  const syllabi = loadSyllabi();
  return (
    <Suspense fallback={<p className="p-6">Loading your test…</p>}>
      <AttemptLoader
        questions={loadAllQuestions()}
        subjectNames={subjectNameMap(syllabi)}
        topicNames={topicNameMap(syllabi)}
        paperNames={{ CS: syllabi.CS.name, DA: syllabi.DA.name }}
      />
    </Suspense>
  );
}
