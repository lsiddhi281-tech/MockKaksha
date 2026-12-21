import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { BlueprintSchema, blueprintTotals } from '../lib/blueprint';
import { listBlueprints, loadBlueprint } from '../lib/blueprintFiles';

const readRaw = (id: string) =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'blueprints', `${id}.json`), 'utf8'));

describe('the real blueprint files', () => {
  for (const id of ['cs-full', 'da-full']) {
    it(`${id} is valid and adds up to a real GATE paper`, () => {
      const bp = BlueprintSchema.parse(readRaw(id));
      const t = blueprintTotals(bp);
      expect(t.questions).toBe(65);
      expect(t.marks).toBe(100);
      expect(t.oneMark).toBe(30); // 5 General Aptitude + 25 subject
      expect(t.twoMark).toBe(35); // 5 General Aptitude + 30 subject
      expect(bp.durationMinutes).toBe(180);
    });
  }
  it('the mixes each add up to 1', () => {
    for (const id of ['cs-full', 'da-full']) {
      const bp = BlueprintSchema.parse(readRaw(id));
      const t = Object.values(bp.typeMix).reduce((a, b) => a + b, 0);
      const d = Object.values(bp.difficultyMix).reduce((a, b) => a + b, 0);
      expect(Math.abs(t - 1) < 1e-9 && Math.abs(d - 1) < 1e-9).toBe(true);
    }
  });
});

describe('loadBlueprint', () => {
  it('loads by id', () => expect(loadBlueprint('cs-full').branch).toBe('CS'));
  it('lists every blueprint', () => expect(listBlueprints()).toHaveLength(2));
  it('unknown id is an error', () => expect(() => loadBlueprint('nope')).toThrow());
  it('refuses path tricks', () => {
    expect(() => loadBlueprint('../package')).toThrow();
    expect(() => loadBlueprint('a/b')).toThrow();
    expect(() => loadBlueprint('')).toThrow();
  });
});

describe('BlueprintSchema', () => {
  it('rejects bad data', () => {
    const good = readRaw('cs-full');
    expect(BlueprintSchema.safeParse({ ...good, branch: 'EC' }).success).toBe(false);
    expect(BlueprintSchema.safeParse({ ...good, ga: { oneMark: -1, twoMark: 5 } }).success).toBe(false);
    expect(BlueprintSchema.safeParse({ ...good, subjects: [] }).success).toBe(false);
    expect(BlueprintSchema.safeParse({ ...good, id: 'Bad Id' }).success).toBe(false);
  });
});
