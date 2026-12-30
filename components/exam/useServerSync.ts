import { useCallback, useEffect, useRef, useState } from 'react';
import { apiSend } from '@/lib/client/api';
import { stateToSnapshot, type Snapshot } from '@/lib/snapshot';
import type { ExamState } from './examState';
import { SyncEngine, classifyStatus, type SyncStatus } from './syncEngine';

async function sendSnapshot(attemptId: string, snapshot: Snapshot, keepalive: boolean) {
  const res = await apiSend('PUT', `/api/attempts/${attemptId}/state`, snapshot, { keepalive });
  return classifyStatus(res.status); // status 0 (no network) becomes 'retry'
}

// Keeps the server's copy of the student's progress up to date while the test runs.
export function useServerSync(state: ExamState): { status: SyncStatus; retry: () => void } {
  const attemptId = state.attemptId;
  const [status, setStatus] = useState<SyncStatus>('idle');
  const [engineKey, setEngineKey] = useState(0);
  const engineRef = useRef<SyncEngine<Snapshot> | null>(null);
  const lastJson = useRef<string | null>(null);
  const force = useRef(false);

  // One engine per test (and a fresh one after "save now").
  useEffect(() => {
    const engine = new SyncEngine<Snapshot>({
      send: (snap, opts) => sendSnapshot(attemptId, snap, opts.keepalive),
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      onStatus: setStatus,
    });
    engineRef.current = engine;
    // Save at once when the tab is hidden or closed, so the last moments are not lost.
    const flush = () => void engine.flushNow(true);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      engine.stop();
      engineRef.current = null;
    };
  }, [attemptId, engineKey]);

  // Send every change. The very first state came from the server, so it needs no saving.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (state.submitted) {
      engine.stop(); // submitting sends the final progress itself
      return;
    }
    const snap = stateToSnapshot(state);
    const json = JSON.stringify(snap);
    const forced = force.current;
    force.current = false;
    if (lastJson.current === null) {
      lastJson.current = json;
      if (!forced) return;
    } else if (json === lastJson.current && !forced) {
      return;
    }
    lastJson.current = json;
    engine.update(snap);
  }, [state, engineKey]);

  // After logging in again: build a new engine and send the current progress straight away.
  const retry = useCallback(() => {
    force.current = true;
    setStatus('idle');
    setEngineKey((k) => k + 1);
  }, []);

  return { status, retry };
}
