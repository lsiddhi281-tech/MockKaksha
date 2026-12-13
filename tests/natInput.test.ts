import { describe, it, expect } from 'vitest';
import { applyKey, MAX_LENGTH } from '../components/exam/natInput';
import { scoreInThirds } from '../lib/scoring';
import type { Question } from '../lib/schema';

const press = (keys: string[], start = '') => keys.reduce((value, key) => applyKey(value, key), start);

describe('digits', () => {
  it('append', () => {
    expect(press(['5'])).toBe('5');
    expect(press(['5', '3', '2'])).toBe('532');
  });
  it('a lone zero is replaced by the next digit', () => {
    expect(press(['0', '7'])).toBe('7');
    expect(press(['-', '0', '7'])).toBe('-7');
  });
  it('zero stays a single zero', () => {
    expect(press(['0', '0', '0'])).toBe('0');
  });
  it('zero then a decimal point keeps the zero', () => {
    expect(press(['0', '.', '5'])).toBe('0.5');
  });
});

describe('decimal point', () => {
  it('only one is allowed', () => {
    expect(press(['3', '.', '1', '.', '4'])).toBe('3.14');
  });
  it('an empty field becomes 0.', () => expect(press(['.'])).toBe('0.'));
  it('after a minus it becomes -0.', () => expect(press(['-', '.', '5'])).toBe('-0.5'));
});

describe('minus sign', () => {
  it('can be typed first', () => expect(press(['-', '5'])).toBe('-5'));
  it('toggles on and off at the front', () => {
    expect(press(['5', '-'])).toBe('-5');
    expect(press(['-', '5', '-'])).toBe('5');
    expect(press(['-', '-'])).toBe('');
  });
  it('never ends up in the middle', () => {
    expect(press(['1', '2', '-', '3'])).toBe('-123');
  });
});

describe('backspace and clear', () => {
  it('backspace removes the last character', () => {
    expect(press(['back'], '123')).toBe('12');
    expect(press(['back'], '-5')).toBe('-');
    expect(press(['back'], '-')).toBe('');
  });
  it('backspace on empty stays empty', () => expect(press(['back'])).toBe(''));
  it('clear all empties the field', () => expect(press(['clear'], '-12.5')).toBe(''));
});

describe('limits', () => {
  it('stops growing at the maximum length', () => {
    const full = '1'.repeat(MAX_LENGTH);
    expect(applyKey(full, '2')).toBe(full);
    expect(applyKey(full, '.')).toBe(full);
    expect(applyKey(full, '-')).toBe(full);
  });
  it('ignores unknown keys', () => expect(applyKey('12', 'x')).toBe('12'));
});

describe('keypad output is always something the scorer understands', () => {
  const natQ = (min: number, max: number): Question =>
    ({ type: 'NAT', marks: 1, nat: { min, max, decimals: 2 }, answer: null }) as unknown as Question;
  it('typed 12.5 scores', () => expect(scoreInThirds(natQ(12.45, 12.55), press(['1', '2', '.', '5']))).toBe(3));
  it('typed -3 scores', () => expect(scoreInThirds(natQ(-3, -3), press(['3', '-']))).toBe(3));
  it('typed 0.5 scores', () => expect(scoreInThirds(natQ(0.5, 0.5), press(['.', '5']))).toBe(3));
  it('a lone minus does not score', () => expect(scoreInThirds(natQ(-1, 1), press(['-']))).toBe(0));
});
