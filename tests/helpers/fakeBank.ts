import fs from 'node:fs';
import path from 'node:path';
import { BlueprintSchema, type Blueprint } from '../../lib/blueprint';
import type { Question } from '../../lib/schema';

export const blueprint = (id: string): Blueprint =>
  BlueprintSchema.parse(JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'blueprints', `${id}.json`), 'utf8')));

const TYPES: Question['type'][] = [...Array(12).fill('MCQ'), ...Array(3).fill('MSQ'), ...Array(5).fill('NAT')];
const DIFFS: Question['difficulty'][] = ['easy', 'easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'hard', 'hard'];

let counter = 0;
export function fake(branch: string, subject: string, marks: 1 | 2, i: number): Question {
  counter++;
  const type = TYPES[i % 20];
  return {
    id: `${branch.toLowerCase()}-${subject}-${String(counter).padStart(5, '0')}`,
    branch, subject, topic: `${subject}-t${i % 4}`, type, marks, difficulty: DIFFS[(i * 3) % 10],
    text: 'Fake question',
    options: type === 'NAT' ? undefined : ['a', 'b', 'c', 'd'],
    answer: type === 'NAT' ? null : type === 'MSQ' ? [0, 1] : [1],
    nat: type === 'NAT' ? { min: 42, max: 42, decimals: 0 } : undefined,
    explanation: 'Secret explanation',
    source: { kind: 'PYQ', year: 2020, set: 1 },
    status: 'published',
  } as Question;
}

// 40 questions for every subject and mark value, plus General Aptitude
export function makePool(bp: Blueprint, perBucket = 40): Question[] {
  const pool: Question[] = [];
  const buckets: [string, string][] = [['GA', 'ga'], ...bp.subjects.map((s): [string, string] => [bp.branch, s.subject])];
  for (const [branch, subject] of buckets) {
    for (const marks of [1, 2] as const) for (let i = 0; i < perBucket; i++) pool.push(fake(branch, subject, marks, i));
  }
  return pool;
}
