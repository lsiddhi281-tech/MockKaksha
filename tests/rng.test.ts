import { describe, it, expect } from 'vitest';
import { apportion, mulberry32, newSeed, shuffle } from '../lib/rng';

describe('mulberry32', () => {
  it('the same seed gives the same sequence', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });
  it('different seeds give different sequences', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
  it('numbers are from 0 up to but not including 1', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 5000; i++) {
      const x = r();
      expect(x >= 0 && x < 1).toBe(true);
    }
  });
  it('is roughly evenly spread', () => {
    const r = mulberry32(99);
    let sum = 0;
    for (let i = 0; i < 10000; i++) sum += r();
    expect(Math.abs(sum / 10000 - 0.5) < 0.02).toBe(true);
  });
  it('accepts negative and very large seeds', () => {
    expect(typeof mulberry32(-5)()).toBe('number');
    expect(typeof mulberry32(2 ** 31 - 1)()).toBe('number');
  });
  it('newSeed makes a whole number', () => {
    const s = newSeed();
    expect(Number.isInteger(s) && s >= 0).toBe(true);
  });
});

describe('shuffle', () => {
  const items = Array.from({ length: 20 }, (_, i) => i);
  it('keeps exactly the same items', () => {
    const out = shuffle(items, mulberry32(1));
    expect([...out].sort((a, b) => a - b)).toEqual(items);
  });
  it('does not change the original list', () => {
    const copy = [...items];
    shuffle(items, mulberry32(1));
    expect(items).toEqual(copy);
  });
  it('is repeatable for one seed and different for another', () => {
    expect(shuffle(items, mulberry32(5))).toEqual(shuffle(items, mulberry32(5)));
    expect(shuffle(items, mulberry32(5))).not.toEqual(shuffle(items, mulberry32(6)));
  });
  it('actually changes the order', () => {
    expect(shuffle(items, mulberry32(3))).not.toEqual(items);
  });
  it('handles empty and one-item lists', () => {
    expect(shuffle([], mulberry32(1))).toEqual([]);
    expect(shuffle(['a'], mulberry32(1))).toEqual(['a']);
  });
});

describe('apportion', () => {
  const sumOf = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

  it('always adds up to exactly the total', () => {
    const mixes: Record<string, number>[] = [
      { MCQ: 0.6, MSQ: 0.15, NAT: 0.25 },
      { easy: 0.4, medium: 0.4, hard: 0.2 },
      { a: 1, b: 1, c: 1 },
      { a: 0.333, b: 0.333, c: 0.334 },
    ];
    for (const mix of mixes) {
      for (let total = 0; total <= 30; total++) {
        for (let seed = 1; seed <= 20; seed++) {
          expect(sumOf(apportion(total, mix, mulberry32(seed)))).toBe(total);
        }
      }
    }
  });
  it('splits evenly when it can', () => {
    expect(apportion(30, { a: 0.5, b: 0.5 }, mulberry32(1))).toEqual({ a: 15, b: 15 });
    expect(apportion(10, { MCQ: 0.6, MSQ: 0.1, NAT: 0.3 }, mulberry32(1))).toEqual({ MCQ: 6, MSQ: 1, NAT: 3 });
  });
  it('ignores shares of zero and never goes negative', () => {
    const out = apportion(7, { a: 1, b: 0, c: 1 }, mulberry32(4));
    expect(out.b).toBe(0);
    expect(out.a + out.c).toBe(7);
  });
  it('shares do not have to add up to 1', () => {
    expect(apportion(10, { a: 3, b: 7 }, mulberry32(1))).toEqual({ a: 3, b: 7 });
  });
  it('total of zero, or shares of zero, give zeros', () => {
    expect(apportion(0, { a: 1, b: 1 }, mulberry32(1))).toEqual({ a: 0, b: 0 });
    expect(apportion(5, { a: 0, b: 0 }, mulberry32(1))).toEqual({ a: 0, b: 0 });
  });
  it('small groups still average out to the mix', () => {
    let msq = 0;
    let mcq = 0;
    const trials = 3000;
    for (let seed = 1; seed <= trials; seed++) {
      const q = apportion(3, { MCQ: 0.6, MSQ: 0.15, NAT: 0.25 }, mulberry32(seed));
      msq += q.MSQ;
      mcq += q.MCQ;
    }
    expect(Math.abs(msq / trials - 0.45) < 0.05).toBe(true); // 3 × 0.15
    expect(Math.abs(mcq / trials - 1.8) < 0.08).toBe(true); // 3 × 0.6
  });
});
