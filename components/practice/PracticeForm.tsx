'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { filterPool, type PoolQuestion } from '@/lib/builder';
import {
  MAX_COUNT,
  MIN_COUNT,
  clampCount,
  practiceToQuery,
  type Branch,
  type Level,
  type PracticeState,
  type QType,
} from '@/lib/practiceParams';
import type { SyllabusFile } from '@/lib/syllabus';

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const TYPE_LABEL: Record<QType, string> = { MCQ: 'Multiple choice (MCQ)', MSQ: 'Multiple select (MSQ)', NAT: 'Numerical answer (NAT)' };
const LEVELS: [Level, string][] = [['any', 'Any'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];

export default function PracticeForm({
  syllabi,
  pool,
  initial,
}: {
  syllabi: Record<'CS' | 'DA' | 'GA', SyllabusFile>;
  pool: PoolQuestion[];
  initial: PracticeState;
}) {
  const router = useRouter();
  const [s, setS] = useState<PracticeState>(initial);

  // Keep the address in step with the form, so the setup can be bookmarked and Back works.
  const update = (next: PracticeState) => {
    setS(next);
    window.history.replaceState(null, '', `?${practiceToQuery(next)}`);
  };

  const subjects = [...syllabi[s.branch].subjects, ...syllabi.GA.subjects];
  const topicsOf = (subjectId: string) => subjects.find((x) => x.id === subjectId)?.topics ?? [];

  const available = useMemo(
    () => filterPool(pool, { branch: s.branch, subjects: s.subjects, topics: s.topics, difficulty: s.difficulty, types: s.types }).length,
    [pool, s.branch, s.subjects, s.topics, s.difficulty, s.types],
  );

  const changeBranch = (branch: Branch) => update({ ...s, branch, subjects: [], topics: [] });
  const changeSubject = (id: string) => {
    const nextSubjects = toggle(s.subjects, id);
    const keep = s.topics.filter((t) => nextSubjects.some((sub) => topicsOf(sub).some((x) => x.id === t)));
    update({ ...s, subjects: nextSubjects, topics: keep });
  };

  const group = 'rounded border p-4';
  const row = 'mb-1 flex min-h-11 cursor-pointer items-center gap-3';

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (available > 0) router.push(`/practice/start?${practiceToQuery(s)}`);
      }}
    >
      <fieldset className={group}>
        <legend className="px-1 font-semibold">Branch</legend>
        {(['CS', 'DA'] as const).map((b) => (
          <label key={b} className={row}>
            <input type="radio" name="branch" checked={s.branch === b} onChange={() => changeBranch(b)} />
            {syllabi[b].name}
          </label>
        ))}
      </fieldset>

      <fieldset className={group}>
        <legend className="px-1 font-semibold">Subjects</legend>
        <p className="mb-2 text-sm opacity-70">Choose none to include every subject.</p>
        {subjects.map((sub) => (
          <label key={sub.id} className={row}>
            <input type="checkbox" checked={s.subjects.includes(sub.id)} onChange={() => changeSubject(sub.id)} />
            {sub.name}
          </label>
        ))}
      </fieldset>

      {s.subjects.length > 0 && (
        <fieldset className={group}>
          <legend className="px-1 font-semibold">Topics</legend>
          <p className="mb-2 text-sm opacity-70">Choose none to include every topic of the selected subjects.</p>
          {s.subjects.map((id) => (
            <details key={id} className="mb-2">
              <summary className="min-h-11 cursor-pointer py-2 font-medium">
                {subjects.find((x) => x.id === id)?.name}
              </summary>
              {topicsOf(id).map((t) => (
                <label key={t.id} className={`${row} pl-4`}>
                  <input
                    type="checkbox"
                    checked={s.topics.includes(t.id)}
                    onChange={() => update({ ...s, topics: toggle(s.topics, t.id) })}
                  />
                  {t.name}
                </label>
              ))}
            </details>
          ))}
        </fieldset>
      )}

      <fieldset className={group}>
        <legend className="px-1 font-semibold">Difficulty</legend>
        <div className="flex flex-wrap gap-x-6">
          {LEVELS.map(([value, label]) => (
            <label key={value} className={row}>
              <input type="radio" name="difficulty" checked={s.difficulty === value} onChange={() => update({ ...s, difficulty: value })} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={group}>
        <legend className="px-1 font-semibold">Question types</legend>
        <p className="mb-2 text-sm opacity-70">Choose none to include all three.</p>
        {(['MCQ', 'MSQ', 'NAT'] as const).map((t) => (
          <label key={t} className={row}>
            <input type="checkbox" checked={s.types.includes(t)} onChange={() => update({ ...s, types: toggle(s.types, t) })} />
            {TYPE_LABEL[t]}
          </label>
        ))}
      </fieldset>

      <fieldset className={group}>
        <legend className="px-1 font-semibold">Number of questions</legend>
        <div className="flex flex-wrap items-center gap-4">
          <input
            type="range"
            min={MIN_COUNT}
            max={MAX_COUNT}
            value={s.count}
            aria-label="Number of questions"
            onChange={(e) => update({ ...s, count: clampCount(Number(e.target.value)) })}
            className="min-w-48 flex-1"
          />
          <input
            type="number"
            min={MIN_COUNT}
            max={MAX_COUNT}
            value={s.count}
            aria-label="Number of questions, as a number"
            onChange={(e) => update({ ...s, count: clampCount(Number(e.target.value) || MIN_COUNT) })}
            className="w-20 rounded border p-2"
          />
        </div>
      </fieldset>

      <div role="status" className="rounded bg-blue-100 p-3 text-blue-950">
        {available === 0 ? (
          <strong>No questions match these choices. Try fewer filters.</strong>
        ) : (
          <>
            <strong>{available}</strong> question{available === 1 ? '' : 's'} available.
            {s.count > available && ` Your test will have ${available} questions, not ${s.count}.`}
          </>
        )}
      </div>

      <button
        type="submit"
        disabled={available === 0}
        className="min-h-11 rounded bg-blue-700 px-6 font-semibold text-white disabled:opacity-40"
      >
        Continue
      </button>
    </form>
  );
}
