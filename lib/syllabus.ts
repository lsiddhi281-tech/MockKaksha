import fs from 'node:fs';
import path from 'node:path';
import type { Catalog } from './practiceParams';

// Server-side only: reads data/syllabus/*.json. In browser code use `import type` for the types.

export interface SyllabusFile {
  branch: string;
  name: string;
  subjects: { id: string; name: string; topics: { id: string; name: string }[] }[];
}
export type Syllabi = { CS: SyllabusFile; DA: SyllabusFile; GA: SyllabusFile };

export function loadSyllabus(file: 'cs' | 'da' | 'ga'): SyllabusFile {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'syllabus', `${file}.json`), 'utf8')) as SyllabusFile;
}

export const loadSyllabi = (): Syllabi => ({ CS: loadSyllabus('cs'), DA: loadSyllabus('da'), GA: loadSyllabus('ga') });

// subject id -> subject name, for every branch and General Aptitude
export function subjectNameMap(s: Syllabi): Record<string, string> {
  const out: Record<string, string> = {};
  for (const file of [s.CS, s.DA, s.GA]) for (const sub of file.subjects) out[sub.id] = sub.name;
  return out;
}

// topic id -> topic name, for every branch and General Aptitude
export function topicNameMap(s: Syllabi): Record<string, string> {
  const out: Record<string, string> = {};
  for (const file of [s.CS, s.DA, s.GA]) for (const sub of file.subjects) for (const t of sub.topics) out[t.id] = t.name;
  return out;
}

export function buildCatalog(s: Syllabi): Catalog {
  const topicsOf = (f: SyllabusFile) => Object.fromEntries(f.subjects.map((sub) => [sub.id, sub.topics.map((t) => t.id)]));
  return { CS: { ...topicsOf(s.CS), ...topicsOf(s.GA) }, DA: { ...topicsOf(s.DA), ...topicsOf(s.GA) } };
}
