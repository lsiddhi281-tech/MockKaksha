'use client';

import Markdown from '@/components/Markdown';
import type { PublicQuestion } from '@/lib/publicQuestion';
import type { Answer } from '@/lib/scoring';
import { useExam } from './ExamProvider';
import NatKeypad from './NatKeypad';

const TYPE_LABEL = {
  MCQ: 'Multiple Choice Question (MCQ)',
  MSQ: 'Multiple Select Question (MSQ)',
  NAT: 'Numerical Answer Type (NAT)',
} as const;

function markingNote(q: PublicQuestion): string {
  if (q.type === 'MCQ') return `Negative marking: ${q.marks === 1 ? '1/3' : '2/3'} mark for a wrong answer`;
  if (q.type === 'MSQ') return 'No negative marking. Select all correct options; there are no partial marks';
  return 'No negative marking';
}

export default function QuestionView({
  question,
  number,
  total,
  sectionName,
}: {
  question: PublicQuestion;
  number: number;
  total: number;
  sectionName: string;
}) {
  const { state, dispatch } = useExam();
  const answer = state.answers[question.id] ?? null;
  const chosen = Array.isArray(answer) ? answer : [];
  const locked = state.submitted;

  const setAnswer = (value: Answer) => dispatch({ type: 'answer', id: question.id, value });

  const toggleOption = (i: number) => {
    const next = chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i].sort((a, b) => a - b);
    setAnswer(next.length > 0 ? next : null);
  };

  return (
    <section className="rounded border p-5" aria-labelledby="question-heading">
      <h2 id="question-heading" className="sr-only">
        Question {number} of {total}
      </h2>

      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm opacity-80">
        <span>
          Question {number} of {total}
        </span>
        <span>{sectionName}</span>
        <span>{TYPE_LABEL[question.type]}</span>
        <span>
          {question.marks} mark{question.marks > 1 ? 's' : ''}
        </span>
      </div>
      <p className="mb-4 text-xs opacity-70">{markingNote(question)}</p>

      <div className="mb-4 text-lg">
        <Markdown>{question.text}</Markdown>
      </div>

      {question.type === 'MCQ' && question.options && (
        <fieldset>
          <legend className="sr-only">Choose one option</legend>
          {question.options.map((option, i) => (
            <label key={i} className="mb-2 flex cursor-pointer items-center gap-3 rounded border p-3">
              <input
                type="radio"
                name={`q-${question.id}`}
                checked={chosen[0] === i}
                onChange={() => setAnswer([i])}
                disabled={locked}
              />
              <span className="[&_p]:m-0">
                <Markdown>{option}</Markdown>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {question.type === 'MSQ' && question.options && (
        <fieldset>
          <legend className="sr-only">Choose one or more options</legend>
          {question.options.map((option, i) => (
            <label key={i} className="mb-2 flex cursor-pointer items-center gap-3 rounded border p-3">
              <input type="checkbox" checked={chosen.includes(i)} onChange={() => toggleOption(i)} disabled={locked} />
              <span className="[&_p]:m-0">
                <Markdown>{option}</Markdown>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      {question.type === 'NAT' && (
        <div>
          <label htmlFor="nat-input" className="mb-1 block text-sm">
            Your answer (use the keypad)
          </label>
          <input
            id="nat-input"
            type="text"
            readOnly
            inputMode="none"
            autoComplete="off"
            className="w-60 rounded border p-2 text-lg"
            value={typeof answer === 'string' ? answer : ''}
          />
          {question.natDecimals !== undefined && (
            <p className="mt-1 text-xs opacity-70">Give the answer to {question.natDecimals} decimal places.</p>
          )}
          <NatKeypad
            value={typeof answer === 'string' ? answer : ''}
            disabled={locked}
            onChange={(next) => setAnswer(next === '' ? null : next)}
          />
        </div>
      )}
    </section>
  );
}
