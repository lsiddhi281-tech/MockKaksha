'use client';

import { useExam } from './ExamProvider';

// The four standard exam buttons. Answers are already stored the moment they are chosen,
// so "Save" here means: keep the answer, drop any review mark, and move on.
export default function ActionBar({ total }: { total: number }) {
  const { state, dispatch } = useExam();
  const id = state.questionIds[state.current];
  const locked = state.submitted;
  const next = Math.min(state.current + 1, total - 1); // on the last question we stay put
  const btn = 'min-h-11 rounded border px-4 text-sm disabled:opacity-40';

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={`${btn} bg-blue-700 font-semibold text-white`}
        disabled={locked}
        onClick={() => {
          dispatch({ type: 'mark', id, value: false });
          dispatch({ type: 'goto', index: next, now: Date.now() });
        }}
      >
        Save and next
      </button>
      <button
        type="button"
        className={btn}
        disabled={locked}
        onClick={() => {
          dispatch({ type: 'mark', id, value: true });
          dispatch({ type: 'goto', index: next, now: Date.now() });
        }}
      >
        Mark for review and next
      </button>
      <button type="button" className={btn} disabled={locked} onClick={() => dispatch({ type: 'clear', id })}>
        Clear response
      </button>
      <button
        type="button"
        className={btn}
        disabled={state.current === 0}
        onClick={() => dispatch({ type: 'goto', index: state.current - 1, now: Date.now() })}
      >
        Previous
      </button>
    </div>
  );
}
