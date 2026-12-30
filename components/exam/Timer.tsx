'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useExam } from './ExamProvider';
import { formatTime, isLow, nextWarning } from './timerLogic';
import { useCountdown } from './useCountdown';

export default function Timer() {
  const { state, dispatch, clockOffset } = useExam();
  const onEnd = useCallback(() => dispatch({ type: 'submit', now: Date.now() }), [dispatch]); // Day 6 adds the full submit flow
  const left = useCountdown(state.endsAt, onEnd, clockOffset);
  const shown = useRef<number[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  // Show each warning once: 30, 10, 5 and 1 minutes left.
  useEffect(() => {
    if (left === null || state.submitted) return;
    const w = nextWarning(left, shown.current);
    if (w.minutes !== null) {
      shown.current = w.shown;
      setBanner(`${w.minutes} minute${w.minutes === 1 ? '' : 's'} left`);
    }
  }, [left, state.submitted]);

  // Hide the warning after 10 seconds.
  useEffect(() => {
    if (!banner) return;
    const id = setTimeout(() => setBanner(null), 10_000);
    return () => clearTimeout(id);
  }, [banner]);

  const text = state.submitted ? 'Submitted' : left === null ? '--:--:--' : formatTime(left);
  const low = !state.submitted && left !== null && isLow(left);

  return (
    <div className="text-right">
      <div role="timer" aria-label="Time left" className={`text-2xl font-semibold tabular-nums ${low ? 'text-red-600' : ''}`}>
        {text}
      </div>
      {/* Announced to screen readers only when a warning appears, never every second */}
      <div aria-live="assertive" className={banner ? 'mt-1 rounded bg-amber-200 px-2 py-1 text-sm text-amber-950' : 'sr-only'}>
        {banner}
      </div>
    </div>
  );
}
