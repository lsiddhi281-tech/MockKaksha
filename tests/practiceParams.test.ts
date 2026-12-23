import { describe, it, expect } from 'vitest';
import { clampCount, defaultPractice, parsePracticeParams, practiceToQuery, type Catalog, type PracticeState } from '../lib/practiceParams';

const catalog: Catalog = {
  CS: { os: ['os-mem', 'os-sched'], db: ['db-sql'], ga: ['ga-verbal', 'ga-quant'] },
  DA: { ml: ['ml-reg'], ps: ['ps-prob'], ga: ['ga-verbal', 'ga-quant'] },
};
const parse = (raw: Record<string, string | string[] | undefined>) => parsePracticeParams(raw, catalog);

describe('parsePracticeParams: good input', () => {
  it('an empty address gives the defaults', () => {
    expect(parse({})).toEqual(defaultPractice());
    expect(defaultPractice().count).toBe(20);
  });
  it('reads every field', () => {
    expect(parse({ branch: 'DA', subjects: 'ml,ga', topics: 'ml-reg,ga-quant', difficulty: 'hard', types: 'NAT,MSQ', count: '30' })).toEqual({
      branch: 'DA', subjects: ['ml', 'ga'], topics: ['ml-reg', 'ga-quant'], difficulty: 'hard', types: ['NAT', 'MSQ'], count: 30,
    });
  });
  it('takes the first value when a name is repeated', () => {
    const r = parse({ branch: ['DA', 'CS'], count: ['10', '50'] });
    expect(r.branch).toBe('DA');
    expect(r.count).toBe(10);
  });
});

describe('parsePracticeParams: bad input is cleaned up', () => {
  it('unknown branch becomes CS', () => expect(parse({ branch: 'EE' }).branch).toBe('CS'));
  it('subjects must belong to the branch', () => {
    expect(parse({ branch: 'CS', subjects: 'os,ml,nope' }).subjects).toEqual(['os']);
    expect(parse({ branch: 'DA', subjects: 'os,ml' }).subjects).toEqual(['ml']);
  });
  it('General Aptitude is allowed in both branches', () => {
    expect(parse({ branch: 'CS', subjects: 'ga' }).subjects).toEqual(['ga']);
    expect(parse({ branch: 'DA', subjects: 'ga' }).subjects).toEqual(['ga']);
  });
  it('object property names are not subjects', () => {
    expect(parse({ subjects: 'constructor,__proto__,toString' }).subjects).toEqual([]);
  });
  it('topics must belong to a chosen subject', () => {
    expect(parse({ subjects: 'os', topics: 'os-mem,db-sql,zzz' }).topics).toEqual(['os-mem']);
    expect(parse({ subjects: '', topics: 'os-mem' }).topics).toEqual([]);
  });
  it('repeats are removed', () => {
    expect(parse({ subjects: 'os,os,db' }).subjects).toEqual(['os', 'db']);
    expect(parse({ types: 'MCQ,MCQ' }).types).toEqual(['MCQ']);
  });
  it('bad difficulty becomes any', () => {
    expect(parse({ difficulty: 'extreme' }).difficulty).toBe('any');
    expect(parse({ difficulty: 'easy' }).difficulty).toBe('easy');
  });
  it('bad types are dropped', () => expect(parse({ types: 'MCQ,XYZ,nat' }).types).toEqual(['MCQ']));
  it('the count is kept between 5 and 65', () => {
    expect(parse({ count: '1' }).count).toBe(5);
    expect(parse({ count: '500' }).count).toBe(65);
    expect(parse({ count: '12.6' }).count).toBe(13);
    expect(parse({ count: 'abc' }).count).toBe(20);
    expect(parse({ count: '' }).count).toBe(20);
    expect(parse({ count: '-8' }).count).toBe(5);
  });
  it('spaces around commas are ignored', () => expect(parse({ subjects: ' os , db ' }).subjects).toEqual(['os', 'db']));
});

describe('practiceToQuery', () => {
  it('writes only what differs from the defaults, plus branch and count', () => {
    expect(practiceToQuery(defaultPractice())).toBe('branch=CS&count=20');
  });
  it('round-trips a full state', () => {
    const state: PracticeState = { branch: 'CS', subjects: ['os', 'db'], topics: ['os-mem'], difficulty: 'medium', types: ['MCQ', 'NAT'], count: 40 };
    const params = Object.fromEntries(new URLSearchParams(practiceToQuery(state)));
    expect(parse(params)).toEqual(state);
  });
  it('round-trips the defaults', () => {
    const params = Object.fromEntries(new URLSearchParams(practiceToQuery(defaultPractice())));
    expect(parse(params)).toEqual(defaultPractice());
  });
});

describe('clampCount', () => {
  it('limits and rounds', () => {
    expect(clampCount(4)).toBe(5);
    expect(clampCount(66)).toBe(65);
    expect(clampCount(20.4)).toBe(20);
  });
});
