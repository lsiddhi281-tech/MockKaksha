import { useEffect, useRef, useState } from 'react';
import { remainingMs } from './timerLogic';

// Returns the milliseconds left, or null before the first reading (so nothing reads the clock
// while the page is being built). It recomputes from the end time every second instead of
// counting down a variable, so a sleeping tab or phone cannot give extra time.
export function useCountdown(endsAt: number, onEnd: () => void, offsetMs = 0): number | null {
  const [left, setLeft] = useState<number | null>(null);
  const onEndRef = useRef(onEnd);
  const firedRef = useRef(false);

  useEffect(() => {
    onEndRef.current = onEnd;
  });

  useEffect(() => {
    firedRef.current = false;
    const tick = () => {
      const ms = remainingMs(endsAt, Date.now() + offsetMs);
      setLeft(ms);
      if (ms === 0 && !firedRef.current) {
        firedRef.current = true; // fire the end action only once
        onEndRef.current();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick(); // catch up straight after waking
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [endsAt, offsetMs]);

  return left;
}
