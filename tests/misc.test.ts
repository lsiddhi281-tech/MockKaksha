import { describe, expect, it } from 'vitest';
import { toPublicQuestion } from '../lib/publicQuestion';
import { safeNext } from '../lib/safeNext';
import { readJson, respond, json } from '../lib/server/http';
import { practiceTitle } from '../lib/titles';
import { fake } from './helpers/fakeBank';

describe('safeNext (where to go after logging in)', () => {
  it('allows plain paths on this site', () => {
    expect(safeNext('/dashboard')).toBe('/dashboard');
    expect(safeNext('/attempt/abc?x=1#top')).toBe('/attempt/abc?x=1#top');
    expect(safeNext('/mock/cs')).toBe('/mock/cs');
  });
  it('falls back for anything that could leave the site', () => {
    for (const bad of ['//evil.com', 'https://evil.com', 'http://evil.com/x', '/\\evil.com', 'javascript:alert(1)', 'evil.com', '', null, undefined, '/..//evil.com\\x']) {
      expect(safeNext(bad as string | null | undefined)).toBe('/dashboard');
    }
  });
  it('uses the fallback you give it', () => expect(safeNext('//x', '/')).toBe('/'));
});

describe('toPublicQuestion', () => {
  it('keeps what a student needs and nothing else', () => {
    const p = toPublicQuestion({ ...fake('CS', 'os', 1, 0), secretField: 'leak' } as never);
    expect(Object.keys(p).sort()).toEqual(['branch', 'difficulty', 'id', 'marks', 'options', 'status', 'subject', 'text', 'topic', 'type']);
    expect(JSON.stringify(p)).not.toContain('Secret');
    expect(JSON.stringify(p)).not.toContain('leak');
  });
  it('NAT questions reveal only the decimal places', () => {
    const nat = fake('CS', 'os', 1, 15);
    expect(nat.type).toBe('NAT');
    const p = toPublicQuestion(nat);
    expect(p.natDecimals).toBe(0);
    expect(JSON.stringify(p)).not.toContain('42');
  });
});

describe('readJson', () => {
  const req = (body: string, headers: Record<string, string> = {}) => new Request('http://x/api', { method: 'POST', body, headers });
  it('reads valid JSON', async () => {
    expect(await readJson(req('{"a":1}'))).toEqual({ ok: true, value: { a: 1 } });
  });
  it('rejects invalid JSON and empty bodies', async () => {
    expect(await readJson(req('{oops'))).toEqual({ ok: false, status: 400 });
    expect(await readJson(req(''))).toEqual({ ok: false, status: 400 });
  });
  it('allows an empty body when asked', async () => {
    expect(await readJson(req(''), { allowEmpty: true })).toEqual({ ok: true, value: undefined });
  });
  it('refuses bodies that are too big', async () => {
    expect(await readJson(req('x'.repeat(200)), { maxBytes: 100 })).toEqual({ ok: false, status: 413 });
    expect(await readJson(req('{}', { 'content-length': '999999' }), { maxBytes: 100 })).toEqual({ ok: false, status: 413 });
  });
  it('counts bytes, not letters', async () => {
    expect(await readJson(req(JSON.stringify({ a: 'é'.repeat(60) })), { maxBytes: 100 })).toEqual({ ok: false, status: 413 });
  });
});

describe('respond', () => {
  it('maps results to the right status codes', async () => {
    expect((await respond({ ok: true, data: { x: 1 } })).status).toBe(200);
    const cases: [Parameters<typeof respond>[0], number][] = [
      [{ ok: false, error: 'bad_request' }, 400], [{ ok: false, error: 'not_found' }, 404], [{ ok: false, error: 'conflict' }, 409],
      [{ ok: false, error: 'time_up' }, 410], [{ ok: false, error: 'rate_limited' }, 429], [{ ok: false, error: 'bank_incomplete' }, 503],
    ];
    for (const [out, status] of cases) expect(respond(out).status).toBe(status);
    expect(await respond({ ok: false, error: 'conflict' }).json()).toEqual({ error: 'conflict' });
    expect(json({ a: 1 }, 201).status).toBe(201);
  });
});

describe('practiceTitle', () => {
  const names = { os: 'Operating System', db: 'Databases' };
  it('names the subjects and level', () => {
    expect(practiceTitle({ subjects: ['os'], difficulty: 'any' }, names, 'CS')).toBe('Practice: Operating System');
    expect(practiceTitle({ subjects: ['os', 'db'], difficulty: 'hard' }, names, 'CS')).toBe('Practice: Operating System, Databases (hard)');
    expect(practiceTitle({ subjects: [], difficulty: 'any' }, names, 'Computer Science')).toBe('Practice: Computer Science, all subjects');
  });
});
