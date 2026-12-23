import fs from 'node:fs';
import path from 'node:path';

// Makes clearly-labelled FAKE questions so you can try full mocks before your real bank is big enough.
// Output: data/questions/dev-fake/*.json   (delete that folder before you launch!)
// Run with:  npm run make-fake-bank

type Syllabus = { branch: string; subjects: { id: string; topics: { id: string }[] }[] };
const root = process.cwd();
const read = (file: string): Syllabus => JSON.parse(fs.readFileSync(path.join(root, 'data', 'syllabus', file), 'utf8'));
const outDir = path.join(root, 'data', 'questions', 'dev-fake');
fs.mkdirSync(outDir, { recursive: true });

const PER_BUCKET = 12; // per subject and mark value: enough to build a few different papers
const TYPES = ['MCQ', 'MCQ', 'MCQ', 'MCQ', 'MCQ', 'MCQ', 'MCQ', 'MSQ', 'MSQ', 'NAT', 'NAT', 'NAT'];
const LEVELS = ['easy', 'easy', 'easy', 'easy', 'easy', 'medium', 'medium', 'medium', 'medium', 'medium', 'hard', 'hard'];

let total = 0;
for (const file of ['cs.json', 'da.json', 'ga.json']) {
  const syllabus = read(file);
  const questions: Record<string, unknown>[] = [];
  for (const subject of syllabus.subjects) {
    let number = 9000; // fake ids start at 9001, far from your real ones
    for (const marks of [1, 2]) {
      for (let i = 0; i < PER_BUCKET; i++) {
        number++;
        const type = TYPES[i % TYPES.length];
        const q: Record<string, unknown> = {
          id: `${syllabus.branch.toLowerCase()}-${subject.id}-${number}`,
          branch: syllabus.branch,
          subject: subject.id,
          topic: subject.topics[i % subject.topics.length].id,
          type,
          marks,
          difficulty: LEVELS[i % LEVELS.length],
          text:
            type === 'MCQ' ? 'FAKE TEST QUESTION. Choose option B.'
            : type === 'MSQ' ? 'FAKE TEST QUESTION. Choose options A and C.'
            : 'FAKE TEST QUESTION. Type the number 42.',
        };
        if (type !== 'NAT') q.options = ['Option A', 'Option B', 'Option C', 'Option D'];
        q.answer = type === 'MCQ' ? [1] : type === 'MSQ' ? [0, 2] : null;
        if (type === 'NAT') q.nat = { min: 42, max: 42, decimals: 0 };
        q.explanation = 'Fake question, for testing only. Delete data/questions/dev-fake before launch.';
        q.source = { kind: 'AI', basedOn: [] };
        q.status = 'published';
        questions.push(q);
      }
    }
  }
  fs.writeFileSync(path.join(outDir, file), JSON.stringify(questions, null, 2) + '\n');
  total += questions.length;
  console.log(`${file}: ${questions.length} fake questions`);
}
console.log(`\nWrote ${total} fake questions to data/questions/dev-fake`);
console.log('Remember: delete that folder before you launch.');
