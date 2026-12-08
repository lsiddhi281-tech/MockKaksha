import fs from 'node:fs';
import path from 'node:path';
import { QuestionSchema } from '../lib/schema';
import { listJsonFiles } from '../lib/questions';

const root = process.cwd();
const errors: string[] = [];
const fail = (message: string) => errors.push(message);
const rel = (file: string) => path.relative(root, file);
const readJson = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));

// ---------- 1. Syllabus files ----------
type Syllabus = { branch: string; subjects: { id: string; topics: { id: string }[] }[] };
const syllabi: Record<string, Map<string, Set<string>>> = {};

for (const file of listJsonFiles(path.join(root, 'data', 'syllabus'))) {
  const s = readJson(file) as Syllabus;
  const subjects = new Map<string, Set<string>>();
  for (const subject of s.subjects) {
    if (subjects.has(subject.id)) fail(`${rel(file)}: duplicate subject id "${subject.id}"`);
    const topics = new Set<string>();
    for (const t of subject.topics) {
      if (topics.has(t.id)) fail(`${rel(file)}: duplicate topic id "${t.id}"`);
      topics.add(t.id);
    }
    subjects.set(subject.id, topics);
  }
  syllabi[s.branch] = subjects;
}

// ---------- 2. Blueprint files ----------
type Blueprint = {
  id: string;
  branch: string;
  durationMinutes: number;
  ga: { oneMark: number; twoMark: number };
  subjects: { subject: string; oneMark: number; twoMark: number }[];
};

for (const file of listJsonFiles(path.join(root, 'data', 'blueprints'))) {
  const b = readJson(file) as Blueprint;
  const where = rel(file);
  const syllabus = syllabi[b.branch];
  if (!syllabus) {
    fail(`${where}: there is no syllabus file for branch "${b.branch}"`);
    continue;
  }
  let one = 0;
  let two = 0;
  for (const s of b.subjects) {
    if (!syllabus.has(s.subject)) fail(`${where}: subject "${s.subject}" is not in the ${b.branch} syllabus`);
    one += s.oneMark;
    two += s.twoMark;
  }
  if (b.ga.oneMark !== 5 || b.ga.twoMark !== 5) fail(`${where}: General Aptitude must be 5 one-mark and 5 two-mark questions`);
  if (one !== 25 || two !== 30) fail(`${where}: subject part must be 25 one-mark and 30 two-mark questions, found ${one} and ${two}`);
  if (b.durationMinutes !== 180) fail(`${where}: duration must be 180 minutes`);
  const questions = 10 + one + two;
  const marks = 15 + one + 2 * two;
  console.log(`Blueprint ${b.id}: ${questions} questions, ${marks} marks`);
  if (questions !== 65 || marks !== 100) fail(`${where}: paper must be 65 questions and 100 marks`);
}

// ---------- 3. Question files ----------
const seen = new Map<string, string>();
const counts: Record<string, number> = {};
let total = 0;

for (const file of listJsonFiles(path.join(root, 'data', 'questions'))) {
  let data: unknown;
  try {
    data = readJson(file);
  } catch (e) {
    fail(`${rel(file)}: not valid JSON (${(e as Error).message})`);
    continue;
  }
  if (!Array.isArray(data)) {
    fail(`${rel(file)}: the file must contain a JSON array of questions`);
    continue;
  }
  data.forEach((item, index) => {
    const id = (item as { id?: string })?.id;
    const label = `${rel(file)} #${index + 1}${id ? ` (${id})` : ''}`;
    const parsed = QuestionSchema.safeParse(item);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        fail(`${label}: ${issue.path.join('.') || 'question'} - ${issue.message}`);
      }
      return;
    }
    const q = parsed.data;
    total++;
    if (seen.has(q.id)) fail(`${label}: id already used in ${seen.get(q.id)}`);
    seen.set(q.id, rel(file));
    if (!q.id.startsWith(`${q.branch.toLowerCase()}-${q.subject}-`)) {
      fail(`${label}: id should start with "${q.branch.toLowerCase()}-${q.subject}-"`);
    }
    const topics = syllabi[q.branch]?.get(q.subject);
    if (!topics) fail(`${label}: subject "${q.subject}" is not in the ${q.branch} syllabus`);
    else if (!topics.has(q.topic)) fail(`${label}: topic "${q.topic}" is not under subject "${q.subject}"`);
    const key = `${q.branch} ${q.type} (${q.status})`;
    counts[key] = (counts[key] ?? 0) + 1;
  });
}

// ---------- Report ----------
console.log(`\nChecked ${total} questions`);
for (const [k, v] of Object.entries(counts).sort()) console.log(`  ${k}: ${v}`);

if (errors.length > 0) {
  console.error(`\n${errors.length} problem(s) found:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('\nAll checks passed.');
