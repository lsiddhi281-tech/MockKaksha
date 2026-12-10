import ExamDemo from '@/components/exam/ExamDemo';
import cs from '@/data/syllabus/cs.json';
import { loadAllQuestions } from '@/lib/questions';

// Open http://localhost:3000/exam-demo to try the exam screen.
export default function ExamDemoPage() {
  const questions = loadAllQuestions();
  const subjectNames = Object.fromEntries(cs.subjects.map((s) => [s.id, s.name]));
  return <ExamDemo questions={questions} subjectNames={subjectNames} paperName={cs.name} />;
}
