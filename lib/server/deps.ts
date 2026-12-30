import 'server-only';
import { loadBlueprint } from '../blueprintFiles';
import { loadAllQuestions } from '../questions';
import { newSeed } from '../rng';
import { loadSyllabi, subjectNameMap } from '../syllabus';
import type { Deps } from './attemptService';
import { createSupabaseRepo } from './supabaseRepo';

// Connects the rules in attemptService.ts to the real world: the real database, the real clock,
// and the question files that ship with the website.
export function makeDeps(): Deps {
  const syllabi = loadSyllabi();
  return {
    repo: createSupabaseRepo(),
    now: () => Date.now(),
    newId: () => crypto.randomUUID(),
    newSeed,
    pool: loadAllQuestions(),
    loadBlueprint,
    branchNames: { CS: syllabi.CS.name, DA: syllabi.DA.name },
    subjectNames: subjectNameMap(syllabi),
  };
}
