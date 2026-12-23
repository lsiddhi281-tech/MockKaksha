import { describe, it, expect } from 'vitest';
import type { StorageLike } from '../lib/attempts';
import { MAX_MESSAGE, MAX_REPORTS, REPORTS_KEY, addReport, parseReports } from '../lib/reports';

class FakeStorage implements StorageLike {
  private m = new Map<string, string>();
  fail = false;
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.fail) throw new Error('full'); this.m.set(k, v); }
}

describe('addReport', () => {
  it('saves a report', () => {
    const st = new FakeStorage();
    expect(addReport(st, 'cs-os-0001', '  The answer key is wrong  ', 123)).toBe(true);
    expect(parseReports(st.getItem(REPORTS_KEY))).toEqual([{ questionId: 'cs-os-0001', message: 'The answer key is wrong', at: 123 }]);
  });
  it('keeps earlier reports', () => {
    const st = new FakeStorage();
    addReport(st, 'a', 'one', 1);
    addReport(st, 'b', 'two', 2);
    expect(parseReports(st.getItem(REPORTS_KEY)).map((r) => r.questionId)).toEqual(['a', 'b']);
  });
  it('rejects an empty message or id', () => {
    const st = new FakeStorage();
    expect(addReport(st, 'a', '   ', 1)).toBe(false);
    expect(addReport(st, '', 'text', 1)).toBe(false);
    expect(st.getItem(REPORTS_KEY)).toBeNull();
  });
  it('cuts very long messages', () => {
    const st = new FakeStorage();
    addReport(st, 'a', 'x'.repeat(5000), 1);
    expect(parseReports(st.getItem(REPORTS_KEY))[0].message).toHaveLength(MAX_MESSAGE);
  });
  it('keeps only the most recent reports', () => {
    const st = new FakeStorage();
    for (let i = 0; i < MAX_REPORTS + 20; i++) addReport(st, `q${i}`, 'm', i);
    const all = parseReports(st.getItem(REPORTS_KEY));
    expect(all).toHaveLength(MAX_REPORTS);
    expect(all[all.length - 1].questionId).toBe(`q${MAX_REPORTS + 19}`);
  });
  it('a failing storage is reported, not thrown', () => {
    const st = new FakeStorage();
    st.fail = true;
    expect(addReport(st, 'a', 'text', 1)).toBe(false);
  });
});

describe('parseReports', () => {
  it('ignores missing, damaged and malformed data', () => {
    expect(parseReports(null)).toEqual([]);
    expect(parseReports('{oops')).toEqual([]);
    expect(parseReports('{"a":1}')).toEqual([]);
    expect(parseReports(JSON.stringify([{ questionId: 'a', message: 'm', at: 1 }, { questionId: 5 }, null]))).toEqual([{ questionId: 'a', message: 'm', at: 1 }]);
  });
});
