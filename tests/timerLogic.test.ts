import { describe, it, expect } from 'vitest';
import { formatTime, isLow, nextWarning, remainingMs } from '../components/exam/timerLogic';

describe('formatTime', () => {
  it('three hours', () => expect(formatTime(3 * 60 * 60 * 1000)).toBe('03:00:00'));
  it('zero and negative', () => {
    expect(formatTime(0)).toBe('00:00:00');
    expect(formatTime(-5000)).toBe('00:00:00');
  });
  it('whole minutes and seconds', () => {
    expect(formatTime(61_000)).toBe('00:01:01');
    expect(formatTime(10 * 60_000 + 5_000)).toBe('00:10:05');
  });
  it('rounds up, so time left never shows as 00:00:00', () => {
    expect(formatTime(1)).toBe('00:00:01');
    expect(formatTime(1500)).toBe('00:00:02');
    expect(formatTime(59_001)).toBe('00:01:00');
  });
  it('the end of the exam reaches 00:00:00 only at zero', () => {
    expect(formatTime(999)).toBe('00:00:01');
    expect(formatTime(0)).toBe('00:00:00');
  });
});

describe('remainingMs and isLow', () => {
  it('counts down and never goes below zero', () => {
    expect(remainingMs(10_000, 4_000)).toBe(6_000);
    expect(remainingMs(10_000, 12_000)).toBe(0);
  });
  it('low time starts at five minutes', () => {
    expect(isLow(5 * 60_000)).toBe(true);
    expect(isLow(5 * 60_000 + 1)).toBe(false);
    expect(isLow(60_000)).toBe(true);
  });
});

describe('nextWarning', () => {
  const min = (m: number) => m * 60_000;
  it('nothing above 30 minutes', () => {
    expect(nextWarning(min(31), []).minutes).toBeNull();
  });
  it('fires at 30 minutes, once', () => {
    const first = nextWarning(min(30), []);
    expect(first.minutes).toBe(30);
    expect(first.shown).toEqual([30]);
    expect(nextWarning(min(29), first.shown).minutes).toBeNull();
  });
  it('fires each threshold in turn', () => {
    let shown: number[] = [];
    const seen: number[] = [];
    for (const m of [31, 30, 20, 10, 9, 5, 4, 1, 0.5]) {
      const w = nextWarning(min(m), shown);
      shown = w.shown;
      if (w.minutes !== null) seen.push(w.minutes);
    }
    expect(seen).toEqual([30, 10, 5, 1]);
  });
  it('after a long sleep, announces only the closest threshold', () => {
    const w = nextWarning(min(4), []);
    expect(w.minutes).toBe(5);
    expect(w.shown).toEqual([30, 10, 5]);
  });
  it('no warning once time is up', () => {
    expect(nextWarning(0, []).minutes).toBeNull();
  });
});
