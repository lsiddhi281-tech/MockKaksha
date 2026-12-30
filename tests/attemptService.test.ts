import { beforeEach, describe, expect, it } from 'vitest';
import { GRACE_MS } from '../lib/server/rules';
import { addErrorReport, getAttemptView, getReview, saveState, startAttempt, submitAttempt, type Deps } from '../lib/server/attemptService';
import { blueprint, makePool } from './helpers/fakeBank';
import { MemoryRepo } from './helpers/memoryRepo';

const csBp = blueprint('cs-full');
const pool = makePool(csBp);
const T0 = 1_700_000_000_000;
const MIN = 60_000;

let repo: MemoryRepo;
let clock: number;
let idCounter: number;
const deps = (): Deps => ({
  repo,
  now: () => clock,
  newId: () => `00000000-0000-4000-8000-${String(++idCounter).padStart(12, '0')}`,
  newSeed: () => 12345,
  pool,
  loadBlueprint: (id) => {
    if (id !== 'cs-full') throw new Error('unknown');
    return csBp;
  },
  branchNames: { CS: 'Computer Science', DA: 'Data Science' },
  subjectNames: { os: 'Operating System', ga: 'General Aptitude' },
});
const ALICE = 'user-alice';
const BOB = 'user-bob';

beforeEach(() => {
  repo = new MemoryRepo();
  clock = T0;
  idCounter = 0;
});

async function startMock(user = ALICE) {
  const r = await startAttempt(deps(), user, { kind: 'mock', blueprintId: 'cs-full' });
  if (!r.ok) throw new Error(`start failed: ${r.error}`);
  return r.data.id;
}
const view = async (id: string, user = ALICE) => {
  const r = await getAttemptView(deps(), user, id);
  if (!r.ok) throw new Error(r.error);
  return r.data;
};

describe('startAttempt: a full mock', () => {
  it('creates a 65-question paper with the server deciding the end time', async () => {
    const id = await startMock();
    const rec = repo.attempts.get(id)!;
    expect(rec.questionIds).toHaveLength(65);
    expect(rec.paper).toHaveLength(65);
    expect(rec.startedAt).toBe(T0);
    expect(rec.endsAt).toBe(T0 + 180 * MIN);
    expect(rec.status).toBe('in_progress');
    expect(rec.title).toBe('Computer Science: full mock');
    expect(rec.blueprintId).toBe('cs-full');
  });
  it('returns the id and end time', async () => {
    const r = await startAttempt(deps(), ALICE, { kind: 'mock', blueprintId: 'cs-full' });
    expect(r.ok && r.data.endsAt).toBe(T0 + 180 * MIN);
  });
  it('rejects an unknown blueprint and nonsense input', async () => {
    for (const body of [{ kind: 'mock', blueprintId: 'nope' }, { kind: 'mock', blueprintId: '../x' }, { kind: 'exam' }, null, 'text', {}, { kind: 'mock' }]) {
      const r = await startAttempt(deps(), ALICE, body);
      expect(r.ok).toBe(false);
      expect(!r.ok && r.error).toBe('bad_request');
    }
  });
  it('refuses to start a mock when the bank is incomplete', async () => {
    const thin = { ...deps(), pool: pool.filter((q) => q.subject !== 'os') };
    const r = await startAttempt(thin, ALICE, { kind: 'mock', blueprintId: 'cs-full' });
    expect(!r.ok && r.error).toBe('bank_incomplete');
    expect(repo.attempts.size).toBe(0);
  });
  it('limits how many tests can be started per hour', async () => {
    for (let i = 0; i < 20; i++) await startMock();
    const r = await startAttempt(deps(), ALICE, { kind: 'mock', blueprintId: 'cs-full' });
    expect(!r.ok && r.error).toBe('rate_limited');
    expect((await startAttempt(deps(), BOB, { kind: 'mock', blueprintId: 'cs-full' })).ok).toBe(true); // another student is unaffected
    clock += 61 * MIN; // an hour later
    expect((await startAttempt(deps(), ALICE, { kind: 'mock', blueprintId: 'cs-full' })).ok).toBe(true);
  });
  it('prefers questions the student has not seen before', async () => {
    const a = await startMock();
    const first = new Set(repo.attempts.get(a)!.questionIds);
    clock += MIN;
    const b = await startMock();
    const overlap = repo.attempts.get(b)!.questionIds.filter((id) => first.has(id));
    expect(overlap).toEqual([]); // the bank has 40 per bucket, a mock needs at most 5
  });
});

describe('startAttempt: a practice test', () => {
  const filters = { branch: 'CS', subjects: ['os'], topics: [], difficulty: 'any', types: [], count: 10 };
  it('builds it, names it and times it by marks', async () => {
    const r = await startAttempt(deps(), ALICE, { kind: 'practice', filters });
    expect(r.ok).toBe(true);
    const rec = repo.attempts.get(r.ok ? r.data.id : '')!;
    expect(rec.questionIds).toHaveLength(10);
    expect(rec.title).toBe('Practice: Operating System');
    const marks = rec.paper.reduce((s, q) => s + q.marks, 0);
    expect(rec.durationMinutes).toBe(Math.ceil((marks * 9) / 5));
    expect(rec.mode).toBe('practice');
    expect(rec.blueprintId).toBeNull();
  });
  it('rejects bad filters', async () => {
    for (const bad of [{ ...filters, count: 3 }, { ...filters, count: 500 }, { ...filters, branch: 'EE' }, { ...filters, types: ['XYZ'] }, { ...filters, difficulty: 'insane' }]) {
      expect((await startAttempt(deps(), ALICE, { kind: 'practice', filters: bad })).ok).toBe(false);
    }
  });
  it('reports when nothing matches', async () => {
    const r = await startAttempt(deps(), ALICE, { kind: 'practice', filters: { ...filters, subjects: ['nope'] } });
    expect(!r.ok && r.error).toBe('bank_incomplete');
  });
});

describe('getAttemptView: what the browser is allowed to see', () => {
  it('never contains answer keys, explanations, NAT ranges or sources', async () => {
    const id = await startMock();
    const v = await view(id);
    expect(v.status).toBe('in_progress');
    const text = JSON.stringify(v);
    for (const leak of ['"answer"', '"explanation"', '"nat"', '"source"', 'Secret explanation', '"min"', '"max"']) expect(text.includes(leak)).toBe(false);
    if (v.status === 'in_progress') {
      expect(v.questions).toHaveLength(65);
      expect(v.questions.find((q) => q.type === 'NAT')?.natDecimals).toBe(0);
      expect(v.serverNow).toBe(T0);
      expect(v.snapshot).toBeNull();
    }
  });
  it('is private to the student who started the test', async () => {
    const id = await startMock(ALICE);
    const r = await getAttemptView(deps(), BOB, id);
    expect(!r.ok && r.error).toBe('not_found');
  });
  it('unknown ids are not found', async () => {
    const r = await getAttemptView(deps(), ALICE, '11111111-1111-4111-8111-111111111111');
    expect(!r.ok && r.error).toBe('not_found');
  });
});

describe('saveState', () => {
  const body = (over: object = {}) => ({ current: 2, answers: {}, marked: {}, visited: { x: true }, timeSpent: {}, enteredAt: T0, ...over });

  it('stores cleaned progress and returns the server time', async () => {
    const id = await startMock();
    const q = repo.attempts.get(id)!.paper;
    const mcq = q.find((x) => x.type === 'MCQ')!;
    clock += 5 * MIN;
    const r = await saveState(deps(), ALICE, id, body({ answers: { [mcq.id]: [2] }, marked: { [mcq.id]: true }, visited: { [mcq.id]: true } }));
    expect(r.ok && r.data.serverNow).toBe(T0 + 5 * MIN);
    const saved = repo.attempts.get(id)!.state!;
    expect(saved.answers[mcq.id]).toEqual([2]);
    expect(saved.marked[mcq.id]).toBe(true);
    expect(saved.current).toBe(2);
  });
  it('the saved progress comes back when the test is reopened', async () => {
    const id = await startMock();
    const mcq = repo.attempts.get(id)!.paper.find((x) => x.type === 'MCQ')!;
    await saveState(deps(), ALICE, id, body({ answers: { [mcq.id]: [1] } }));
    const v = await view(id);
    expect(v.status === 'in_progress' && v.snapshot?.answers[mcq.id]).toEqual([1]);
  });
  it('drops answers that are impossible for the question', async () => {
    const id = await startMock();
    const paper = repo.attempts.get(id)!.paper;
    const mcq = paper.find((x) => x.type === 'MCQ')!;
    const msq = paper.find((x) => x.type === 'MSQ')!;
    const nat = paper.find((x) => x.type === 'NAT')!;
    await saveState(deps(), ALICE, id, body({ answers: { [mcq.id]: [9], [msq.id]: [0, 0], [nat.id]: 'abc', 'not-a-question': [1] } }));
    expect(repo.attempts.get(id)!.state!.answers).toEqual({});
  });
  it('rejects badly shaped data and leaves the old progress alone', async () => {
    const id = await startMock();
    await saveState(deps(), ALICE, id, body({ current: 4 }));
    for (const bad of [null, 'x', [], { current: 'a' }, body({ answers: { a: { x: 1 } } }), { ...body(), timeSpent: { a: -5 } }]) {
      const r = await saveState(deps(), ALICE, id, bad);
      expect(!r.ok && r.error).toBe('bad_request');
    }
    expect(repo.attempts.get(id)!.state!.current).toBe(4);
  });
  it('is private to the student', async () => {
    const id = await startMock(ALICE);
    const r = await saveState(deps(), BOB, id, body());
    expect(!r.ok && r.error).toBe('not_found');
    expect(repo.attempts.get(id)!.state).toBeNull();
  });
  it('still accepts a save just after the end time, within the grace period', async () => {
    const id = await startMock();
    clock = T0 + 180 * MIN + GRACE_MS;
    expect((await saveState(deps(), ALICE, id, body())).ok).toBe(true);
  });
  it('refuses a save after the grace period, and closes the test with the last saved progress', async () => {
    const id = await startMock();
    const mcq = repo.attempts.get(id)!.paper.find((x) => x.type === 'MCQ')!;
    await saveState(deps(), ALICE, id, body({ answers: { [mcq.id]: [1] } })); // correct answer is index 1
    clock = T0 + 180 * MIN + GRACE_MS + 1;
    const late = await saveState(deps(), ALICE, id, body({ answers: { [mcq.id]: [3] } })); // a late change of answer
    expect(!late.ok && late.error).toBe('time_up');
    const rec = repo.attempts.get(id)!;
    expect(rec.status).toBe('submitted');
    expect(rec.state!.answers[mcq.id]).toEqual([1]); // the late answer was never stored
    expect(rec.result!.counts.correct).toBe(1);
  });
  it('refuses saves once submitted', async () => {
    const id = await startMock();
    await submitAttempt(deps(), ALICE, id, undefined);
    const r = await saveState(deps(), ALICE, id, body());
    expect(!r.ok && r.error).toBe('conflict');
  });
});

describe('submitAttempt', () => {
  it('scores the final progress sent with the click', async () => {
    const id = await startMock();
    const paper = repo.attempts.get(id)!.paper;
    const one = paper.find((q) => q.type === 'MCQ' && q.marks === 1)!;
    const wrong = paper.find((q) => q.type === 'MCQ' && q.marks === 2)!;
    const snap = { current: 0, answers: { [one.id]: [1], [wrong.id]: [0] }, marked: {}, visited: {}, timeSpent: { [one.id]: 5000 }, enteredAt: T0 };
    clock += 30 * MIN;
    const r = await submitAttempt(deps(), ALICE, id, snap);
    expect(r.ok && r.data.summary).toEqual({ marks: 0.33, maxMarks: 100, percent: 0.3, counts: { correct: 1, wrong: 1, unattempted: 63 } }); // +1 and -2/3
    const rec = repo.attempts.get(id)!;
    expect(rec.status).toBe('submitted');
    expect(rec.submittedAt).toBe(T0 + 30 * MIN);
    expect(rec.state!.timeSpent[one.id]).toBe(5000);
  });
  it('can be submitted with nothing answered', async () => {
    const id = await startMock();
    const r = await submitAttempt(deps(), ALICE, id, undefined);
    expect(r.ok && r.data.summary?.marks).toBe(0);
  });
  it('is safe to call twice: the second call changes nothing', async () => {
    const id = await startMock();
    const first = await submitAttempt(deps(), ALICE, id, undefined);
    const again = await submitAttempt(deps(), ALICE, id, { current: 0, answers: {}, marked: {}, visited: {}, timeSpent: {}, enteredAt: 0 });
    expect(first.ok && first.data.already).toBe(false);
    expect(again.ok && again.data.already).toBe(true);
    expect(repo.finalizeCalls).toBe(1);
  });
  it('a malformed final payload falls back to the saved progress instead of failing', async () => {
    const id = await startMock();
    const mcq = repo.attempts.get(id)!.paper.find((x) => x.type === 'MCQ' && x.marks === 1)!;
    await saveState(deps(), ALICE, id, { current: 0, answers: { [mcq.id]: [1] }, marked: {}, visited: {}, timeSpent: {}, enteredAt: 0 });
    const r = await submitAttempt(deps(), ALICE, id, { garbage: true });
    expect(r.ok && r.data.summary?.counts.correct).toBe(1);
  });
  it('after the deadline, the final payload is ignored and the saved progress is used', async () => {
    const id = await startMock();
    const mcq = repo.attempts.get(id)!.paper.find((x) => x.type === 'MCQ' && x.marks === 1)!;
    clock = T0 + 180 * MIN + GRACE_MS + 1000;
    const r = await submitAttempt(deps(), ALICE, id, { current: 0, answers: { [mcq.id]: [1] }, marked: {}, visited: {}, timeSpent: {}, enteredAt: 0 });
    expect(r.ok && r.data.summary?.counts.correct).toBe(0);
  });
  it('another student cannot submit your test', async () => {
    const id = await startMock(ALICE);
    const r = await submitAttempt(deps(), BOB, id, undefined);
    expect(!r.ok && r.error).toBe('not_found');
    expect(repo.attempts.get(id)!.status).toBe('in_progress');
  });
});

describe('lazy closing of abandoned tests', () => {
  it('opening an expired test closes it with the last saved progress', async () => {
    const id = await startMock();
    const mcq = repo.attempts.get(id)!.paper.find((x) => x.type === 'MCQ' && x.marks === 1)!;
    await saveState(deps(), ALICE, id, { current: 0, answers: { [mcq.id]: [1] }, marked: {}, visited: {}, timeSpent: {}, enteredAt: 0 });
    clock = T0 + 24 * 60 * MIN; // the next day
    const v = await view(id);
    expect(v.status).toBe('submitted');
    expect(repo.attempts.get(id)!.result!.counts.correct).toBe(1);
  });
});

describe('getReview: answers only after the test is over', () => {
  it('is refused while the test is running', async () => {
    const id = await startMock();
    const r = await getReview(deps(), ALICE, id);
    expect(!r.ok && r.error).toBe('conflict');
  });
  it('includes the keys and explanations after submitting', async () => {
    const id = await startMock();
    const mcq = repo.attempts.get(id)!.paper.find((x) => x.type === 'MCQ' && x.marks === 1)!;
    await submitAttempt(deps(), ALICE, id, { current: 0, answers: { [mcq.id]: [1] }, marked: { [mcq.id]: true }, visited: {}, timeSpent: { [mcq.id]: 7000 }, enteredAt: 0 });
    const r = await getReview(deps(), ALICE, id);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.questions).toHaveLength(65);
      expect(r.data.questions[0].explanation).toBe('Secret explanation');
      expect(r.data.answers[mcq.id]).toEqual([1]);
      expect(r.data.marked[mcq.id]).toBe(true);
      expect(r.data.timeSpent[mcq.id]).toBe(7000);
      expect(r.data.branch).toBe('CS');
    }
  });
  it('works for an expired test that was never submitted', async () => {
    const id = await startMock();
    clock = T0 + 200 * MIN;
    const r = await getReview(deps(), ALICE, id);
    expect(r.ok).toBe(true);
    expect(repo.attempts.get(id)!.status).toBe('submitted');
  });
  it('is private to the student', async () => {
    const id = await startMock(ALICE);
    await submitAttempt(deps(), ALICE, id, undefined);
    const r = await getReview(deps(), BOB, id);
    expect(!r.ok && r.error).toBe('not_found');
  });
  it('history is a snapshot: it survives changes to the question bank', async () => {
    const id = await startMock();
    await submitAttempt(deps(), ALICE, id, undefined);
    const changed = { ...deps(), pool: [] };
    const r = await getReview(changed, ALICE, id);
    expect(r.ok && r.data.questions).toHaveLength(65);
  });
});

describe('addErrorReport', () => {
  it('saves a report for a question in the student’s own test', async () => {
    const id = await startMock();
    const qid = repo.attempts.get(id)!.questionIds[0];
    const r = await addErrorReport(deps(), ALICE, { attemptId: id, questionId: qid, message: '  The key is wrong  ' });
    expect(r.ok).toBe(true);
    expect(repo.reports).toEqual([{ userId: ALICE, attemptId: id, questionId: qid, message: 'The key is wrong' }]);
  });
  it('rejects empty, long and mismatched reports', async () => {
    const id = await startMock();
    const qid = repo.attempts.get(id)!.questionIds[0];
    expect((await addErrorReport(deps(), ALICE, { attemptId: id, questionId: qid, message: '   ' })).ok).toBe(false);
    expect((await addErrorReport(deps(), ALICE, { attemptId: id, questionId: qid, message: 'x'.repeat(1001) })).ok).toBe(false);
    expect((await addErrorReport(deps(), ALICE, { attemptId: id, questionId: 'not-in-this-test', message: 'hi' })).ok).toBe(false);
    expect((await addErrorReport(deps(), BOB, { attemptId: id, questionId: qid, message: 'hi' })).ok).toBe(false);
    expect((await addErrorReport(deps(), ALICE, null)).ok).toBe(false);
    expect(repo.reports).toEqual([]);
  });
});
