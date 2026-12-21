import { z } from 'zod';

// The shape of a blueprint file such as data/blueprints/cs-full.json
const Count = z.number().int().min(0);

export const BlueprintSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  branch: z.enum(['CS', 'DA']),
  durationMinutes: z.number().int().positive(),
  ga: z.object({ oneMark: Count, twoMark: Count }),
  subjects: z.array(z.object({ subject: z.string().min(1), oneMark: Count, twoMark: Count })).min(1),
  typeMix: z.object({ MCQ: z.number().min(0), MSQ: z.number().min(0), NAT: z.number().min(0) }),
  difficultyMix: z.object({ easy: z.number().min(0), medium: z.number().min(0), hard: z.number().min(0) }),
});

export type Blueprint = z.infer<typeof BlueprintSchema>;

export function blueprintTotals(bp: Blueprint): { questions: number; marks: number; oneMark: number; twoMark: number } {
  const one = bp.ga.oneMark + bp.subjects.reduce((s, x) => s + x.oneMark, 0);
  const two = bp.ga.twoMark + bp.subjects.reduce((s, x) => s + x.twoMark, 0);
  return { questions: one + two, marks: one + 2 * two, oneMark: one, twoMark: two };
}
