'use client';

import { useEffect, useReducer, type ReactNode } from 'react';
import { ExamContext } from './ExamProvider';
import { reducer, type ExamState } from './examState';
import { useServerSync } from './useServerSync';

// Like ExamProvider, but the test lives on the server: the starting state comes from the server,
// progress is saved to it as the student works, and the server's clock decides when time is up.
export default function ServerExamProvider({
  initialState,
  clockOffset,
  children,
}: {
  initialState: ExamState;
  clockOffset: number;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { status, retry } = useServerSync(state);

  // Start the stopwatch for the question on screen.
  useEffect(() => {
    dispatch({ type: 'enter', now: Date.now() });
  }, []);

  // The server says the test is over (for example it was submitted in another tab): show the result.
  useEffect(() => {
    if (status !== 'closed') return;
    const id = setTimeout(() => window.location.reload(), 1500);
    return () => clearTimeout(id);
  }, [status]);

  return (
    <ExamContext.Provider value={{ state, dispatch, saveFailed: status === 'offline', clockOffset, syncStatus: status, retrySync: retry }}>
      {children}
    </ExamContext.Provider>
  );
}
