// Pure helpers for the countdown. No clocks and no React in here, so they are easy to test.

export const WARNING_MINUTES = [30, 10, 5, 1];
export const LOW_TIME_MS = 5 * 60 * 1000;

export const remainingMs = (endsAt: number, now: number): number => Math.max(0, endsAt - now);

// Rounds UP to whole seconds, so the clock never shows 00:00:00 while time is still left.
export function formatTime(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(h)}:${two(m)}:${two(s)}`;
}

export const isLow = (ms: number): boolean => ms <= LOW_TIME_MS;

// Decides whether a warning is due. Each warning is shown once. If the device slept and
// several thresholds were passed at once, only the closest one is announced.
export function nextWarning(
  remaining: number,
  alreadyShown: number[],
): { minutes: number | null; shown: number[] } {
  if (remaining <= 0) return { minutes: null, shown: alreadyShown };
  const due = WARNING_MINUTES.filter((m) => remaining <= m * 60_000 && !alreadyShown.includes(m));
  if (due.length === 0) return { minutes: null, shown: alreadyShown };
  return { minutes: Math.min(...due), shown: [...alreadyShown, ...due] };
}
