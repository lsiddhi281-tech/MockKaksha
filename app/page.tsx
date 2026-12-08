import Markdown from '@/components/Markdown';
import { loadAllQuestions } from '@/lib/questions';

// Day 1 check page: lists every published question so you can see the data loads and formulas render.
export default function Home() {
  const questions = loadAllQuestions();
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-1 text-2xl font-bold">GATE mock test: Day 1 check</h1>
      <p className="mb-6 text-sm opacity-70">{questions.length} questions loaded from data/questions</p>
      <ol className="space-y-6">
        {questions.map((q) => (
          <li key={q.id} className="rounded border p-4">
            <p className="mb-2 text-xs opacity-70">
              {q.id} · {q.type} · {q.marks} mark{q.marks > 1 ? 's' : ''} · {q.difficulty}
            </p>
            <Markdown>{q.text}</Markdown>
            {q.options && (
              <ul className="mt-2 list-disc pl-5">
                {q.options.map((option, i) => (
                  <li key={i}>{option}</li>
                ))}
              </ul>
            )}
            {q.nat && <p className="mt-2 text-sm opacity-70">Numerical answer ({q.nat.decimals} decimal places)</p>}
          </li>
        ))}
      </ol>
    </main>
  );
}
