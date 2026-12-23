import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { bankStatus } from '../lib/bankStatus';
import { BlueprintSchema } from '../lib/blueprint';
import type { PoolQuestion } from '../lib/builder';

const csBp = BlueprintSchema.parse(JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'blueprints', 'cs-full.json'), 'utf8')));

let n = 0;
const q = (branch: PoolQuestion['branch'], subject: string, marks: 1 | 2, status: PoolQuestion['status'] = 'published'): PoolQuestion => ({
  id: `${branch}-${subject}-${++n}`, branch, subject, topic: `${subject}-t`, type: 'MCQ', marks, difficulty: 'easy', status,
});
const many = (count: number, ...args: [PoolQuestion['branch'], string, 1 | 2, PoolQuestion['status']?]) =>
  Array.from({ length: count }, () => q(...args));

// a bank with exactly what one mock needs
function fullBank(): PoolQuestion[] {
  const pool = [...many(5, 'GA', 'ga', 1), ...many(5, 'GA', 'ga', 2)];
  for (const s of csBp.subjects) pool.push(...many(s.oneMark, 'CS', s.subject, 1), ...many(s.twoMark, 'CS', s.subject, 2));
  return pool;
}

describe('bankStatus', () => {
  it('an empty bank is not ready and every row is missing', () => {
    const s = bankStatus(csBp, []);
    expect(s.ready).toBe(false);
    expect(s.missing).toHaveLength(s.rows.length);
  });
  it('has a row for General Aptitude and each subject mark value', () => {
    const s = bankStatus(csBp, []);
    expect(s.rows).toHaveLength(2 + csBp.subjects.length * 2);
    expect(s.rows[0]).toEqual({ subject: 'ga', marks: 1, needed: 5, available: 0 });
  });
  it('exactly enough is ready', () => {
    const s = bankStatus(csBp, fullBank());
    expect(s.ready).toBe(true);
    expect(s.missing).toEqual([]);
  });
  it('one question short is reported', () => {
    const bank = fullBank();
    const i = bank.findIndex((x) => x.subject === 'os' && x.marks === 2);
    bank.splice(i, 1);
    const s = bankStatus(csBp, bank);
    expect(s.ready).toBe(false);
    expect(s.missing).toEqual([{ subject: 'os', marks: 2, needed: 3, available: 2 }]);
  });
  it('drafts and other branches do not count', () => {
    const bank = fullBank().map((x) => (x.subject === 'cn' ? { ...x, status: 'draft' as const } : x));
    bank.push(...many(50, 'DA', 'os', 1)); // wrong branch for a CS blueprint
    const s = bankStatus(csBp, bank);
    expect(s.missing.map((r) => r.subject)).toEqual(['cn', 'cn']);
    expect(s.rows.find((r) => r.subject === 'os' && r.marks === 1)?.available).toBe(2);
  });
  it('extra questions are fine', () => {
    expect(bankStatus(csBp, [...fullBank(), ...many(30, 'CS', 'os', 1)]).ready).toBe(true);
  });
});
