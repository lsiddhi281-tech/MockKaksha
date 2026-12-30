import { formatMarks } from './format';
import type { AttemptListItem } from './server/repo';
import { GRACE_MS } from './server/rules';
import { formatTime, remainingMs } from '../components/exam/timerLogic';

export interface ListLabel {
  state: 'running' | 'timeUp' | 'finished';
  detail: string; // for example "1:42:10 left" or "63.5 / 100"
  action: 'Resume' | 'View result';
}

// What to show next to a test on the dashboard.
export function describeListItem(item: AttemptListItem, now: number): ListLabel {
  if (item.status === 'submitted') {
    const score = item.marks !== null && item.maxMarks !== null ? `${formatMarks(item.marks)} / ${formatMarks(item.maxMarks)}` : 'finished';
    return { state: 'finished', detail: score, action: 'View result' };
  }
  if (now > item.endsAt + GRACE_MS) return { state: 'timeUp', detail: 'Time is up', action: 'View result' };
  return { state: 'running', detail: `${formatTime(remainingMs(item.endsAt, now))} left`, action: 'Resume' };
}
