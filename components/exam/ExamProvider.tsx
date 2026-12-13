'use client';

import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react';
import { createInitialState, reducer, type Action, type ExamState } from './examState';
import { usePersistence } from './usePersistence';

interface ExamContextValue {
  state: ExamState;
  dispatch: Dispatch<Action>;
  saveFailed: boolean; // true when this device could not save progress
}

const ExamContext = createContext<ExamContextValue | null>(null);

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

  return (
    <ExamContext.Provider value={{ state, dispatch, saveFailed }}>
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
