import { useEffect, useRef, useState, type Dispatch } from 'react';
import type { Action, ExamState } from './examState';
import { parseSaved, storageKey } from './persist';

// Restores a saved attempt when the page opens, then saves every change to this device.
export function usePersistence(state: ExamState, dispatch: Dispatch<Action>) {
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const latest = useRef(state);

  useEffect(() => {
    latest.current = state;
  });

  const save = () => {
    try {
      window.localStorage.setItem(storageKey(latest.current.attemptId), JSON.stringify(latest.current));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true); // for example private browsing, or storage is full
    }
  };

  // 1. On first load, restore the saved attempt if there is one.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey(state.attemptId));
      const saved = parseSaved(raw, state.attemptId, state.questionIds);
      if (saved) dispatch({ type: 'restore', state: saved });
    } catch {
      setSaveFailed(true);
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Save 300 ms after the last change. Nothing is saved until step 1 has finished,
  //    otherwise the empty starting state could overwrite the saved one.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(save, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, ready]);

  // 3. Save at once when the tab is hidden or closed, so the last 300 ms are not lost.
  useEffect(() => {
    if (!ready) return;
    const onHide = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // 4. Ask for confirmation before the tab is closed while the test is running.
  useEffect(() => {
    if (state.submitted) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state.submitted]);

  return { ready, saveFailed };
}
