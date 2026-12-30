import { describe, expect, it } from 'vitest';
import { describeListItem } from '../lib/dashboardLabels';
import type { AttemptListItem } from '../lib/server/repo';
import { GRACE_MS } from '../lib/server/rules';

const NOW = 1_700_000_000_000;
const item = (over: Partial<AttemptListItem> = {}): AttemptListItem => ({
  id: 'a', title: 'Mock', mode: 'mock', status: 'in_progress', startedAt: NOW - 3_600_000, endsAt: NOW + 7_200_000,
  durationMinutes: 180, questionCount: 65, marks: null, maxMarks: null, ...over,
});

describe('describeListItem', () => {
  it('a running test can be resumed and shows the time left', () => {
    expect(describeListItem(item(), NOW)).toEqual({ state: 'running', detail: '02:00:00 left', action: 'Resume' });
  });
  it('a finished test shows its score', () => {
    expect(describeListItem(item({ status: 'submitted', marks: 63.5, maxMarks: 100 }), NOW)).toEqual({ state: 'finished', detail: '63.5 / 100', action: 'View result' });
  });
  it('a finished test with no score still opens', () => {
    expect(describeListItem(item({ status: 'submitted' }), NOW).detail).toBe('finished');
  });
  it('a negative score is shown as it is', () => {
    expect(describeListItem(item({ status: 'submitted', marks: -1.33, maxMarks: 100 }), NOW).detail).toBe('-1.33 / 100');
  });
  it('a test past its end time (and the grace period) is shown as time up', () => {
    const late = item({ endsAt: NOW - GRACE_MS - 1 });
    expect(describeListItem(late, NOW)).toEqual({ state: 'timeUp', detail: 'Time is up', action: 'View result' });
  });
  it('a test just past its end time, within the grace period, still counts as running', () => {
    expect(describeListItem(item({ endsAt: NOW - 1000 }), NOW).state).toBe('running');
  });
});
