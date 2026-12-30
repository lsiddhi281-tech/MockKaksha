'use client';

import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from 'react';
import { createInitialState, reducer, type Action, type ExamState } from './examState';
import type { SyncStatus } from './syncEngine';
import { usePersistence } from './usePersistence';

export interface ExamContextValue {
  state: ExamState;
  dispatch: Dispatch<Action>;
  saveFailed: boolean; // true when progress could not be saved (on this device, or to the server)
  clockOffset: number; // server time minus this device's time, in milliseconds (0 when there is no server)
  syncStatus?: SyncStatus; // only set when the test is saved to the server
  retrySync?: () => void; // start saving again, for example after logging in again
}

export const ExamContext = createContext<ExamContextValue | null>(null);

export function ExamProvider({
  attemptId,
  questionIds,
  endsAt,
  children,
}: {
  attemptId: string;
  questionIds: string[];
  endsAt: number;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(reducer, { attemptId, questionIds, endsAt }, (init) =>
    createInitialState(init.attemptId, init.questionIds, init.endsAt),
  );
  const { ready, saveFailed } = usePersistence(state, dispatch);

  // Start the stopwatch for question 1 once the saved progress (if any) has been restored.
  useEffect(() => {
    if (ready) dispatch({ type: 'enter', now: Date.now() });
  }, [ready]);

  return (
    <ExamContext.Provider value={{ state, dispatch, saveFailed, clockOffset: 0 }}>
      {ready ? children : <p className="p-6">Restoring your progress…</p>}
    </ExamContext.Provider>
  );
}

// Any component inside <ExamProvider> can call this to read the state or send actions.
export function useExam(): ExamContextValue {
  const ctx = useContext(ExamContext);
  if (!ctx) throw new Error('useExam must be used inside <ExamProvider>');
  return ctx;
}
