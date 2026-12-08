import fs from 'node:fs';
import path from 'node:path';
import { QuestionSchema, type Question } from './schema';

// Returns every .json file inside a folder, including sub-folders, in a stable order.
export function listJsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...listJsonFiles(full));
    else if (entry.name.endsWith('.json')) found.push(full);
  }
  return found.sort();
}

// Loads and checks every question. By default only published questions are returned.
export function loadAllQuestions(publishedOnly = true): Question[] {
  const dir = path.join(process.cwd(), 'data', 'questions');
  const all: Question[] = [];
  for (const file of listJsonFiles(dir)) {
    const items: unknown[] = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const item of items) all.push(QuestionSchema.parse(item));
  }
  return publishedOnly ? all.filter((q) => q.status === 'published') : all;
}
