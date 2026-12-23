import { describe, it, expect } from 'vitest';
import { formatDuration, formatMarks, formatNatRange, formatPercent, optionLetter, sourceLabel } from '../lib/format';

describe('formatDuration', () => {
  it('seconds, minutes and hours', () => {
    expect(formatDuration(0)).toBe('0 s');
    expect(formatDuration(42_000)).toBe('42 s');
    expect(formatDuration(60_000)).toBe('1 min');
    expect(formatDuration(90_000)).toBe('1 min 30 s');
    expect(formatDuration(3_600_000)).toBe('1 h 0 min');
    expect(formatDuration(4_500_000)).toBe('1 h 15 min');
  });
  it('rounds to the nearest second and ignores negatives', () => {
    expect(formatDuration(1_400)).toBe('1 s');
    expect(formatDuration(1_600)).toBe('2 s');
    expect(formatDuration(-5_000)).toBe('0 s');
  });
});

describe('formatPercent', () => {
  it('rounds and handles nothing', () => {
    expect(formatPercent(0.5)).toBe('50%');
    expect(formatPercent(1 / 3)).toBe('33%');
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(null)).toBe('–');
  });
});

describe('formatMarks', () => {
  it('trims to two decimals', () => {
    expect(formatMarks(3.5)).toBe('3.5');
    expect(formatMarks(33.333)).toBe('33.33');
    expect(formatMarks(-0.33)).toBe('-0.33');
    expect(formatMarks(12)).toBe('12');
    expect(formatMarks(0)).toBe('0');
  });
});

describe('small helpers', () => {
  it('option letters', () => {
    expect(optionLetter(0)).toBe('A');
    expect(optionLetter(3)).toBe('D');
  });
  it('NAT ranges', () => {
    expect(formatNatRange({ min: 45, max: 45 })).toBe('45');
    expect(formatNatRange({ min: 12.45, max: 12.55 })).toBe('12.45 to 12.55');
  });
  it('source labels', () => {
    expect(sourceLabel({ kind: 'PYQ', year: 2019, set: 2 })).toBe('GATE 2019 Set 2');
    expect(sourceLabel({ kind: 'PYQ', year: 2021 })).toBe('GATE 2021');
    expect(sourceLabel({ kind: 'AI', basedOn: [] })).toBe('AI-generated practice question');
  });
});
