import { z } from 'zod';

// One schema describes every question in the project (CS, DA and General Aptitude).
export const QuestionSchema = z
  .object({
    id: z.string().regex(/^[a-z]+-[a-z]+-\d{4}$/, 'id must look like cs-os-0001'),
    branch: z.enum(['CS', 'DA', 'GA']),
    subject: z.string().min(1),
    topic: z.string().min(1),
    type: z.enum(['MCQ', 'MSQ', 'NAT']),
    marks: z.union([z.literal(1), z.literal(2)]),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    text: z.string().min(5),
    options: z.array(z.string().min(1)).optional(),
    answer: z.array(z.number().int().min(0)).nullable().optional(),
    nat: z
      .object({
        min: z.number(),
        max: z.number(),
        decimals: z.number().int().min(0).max(3),
      })
      .optional(),
    explanation: z.string().min(5),
    source: z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('PYQ'),
        year: z.number().int().min(2000).max(2100),
        set: z.number().int().min(1).max(3).optional(),
      }),
      z.object({ kind: z.literal('AI'), basedOn: z.array(z.string()) }),
    ]),
    status: z.enum(['draft', 'reviewed', 'published']),
  })
  .superRefine((q, ctx) => {
    const bad = (message: string) => ctx.addIssue({ code: 'custom', message });

    if (q.type === 'MCQ' || q.type === 'MSQ') {
      if (!q.options || q.options.length !== 4) bad(`${q.type} must have exactly 4 options`);
      if (q.nat) bad(`${q.type} must not have a nat range`);
      const a = q.answer ?? [];
      const n = q.options?.length ?? 0;
      if (a.some((i) => i >= n)) bad('answer index is outside the options');
      if (new Set(a).size !== a.length) bad('answer has repeated indexes');
      if (q.type === 'MCQ' && a.length !== 1) bad('MCQ must have exactly 1 correct answer');
      if (q.type === 'MSQ' && a.length < 1) bad('MSQ must have at least 1 correct answer');
    } else {
      if (q.options) bad('NAT must not have options');
      if (!q.nat) bad('NAT must have a nat range');
      else if (q.nat.min > q.nat.max) bad('nat.min must not be greater than nat.max');
      if (q.answer) bad('NAT must have answer set to null');
    }
  });

export type Question = z.infer<typeof QuestionSchema>;
