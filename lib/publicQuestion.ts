import type { Question } from './schema';

// What the browser is allowed to see while a test is running: no answer key, no explanation,
// no NAT range, no source. A fixed list of fields, so a field added to questions later can never
// leak by accident.
export type PublicQuestion = Pick<Question, 'id' | 'branch' | 'subject' | 'topic' | 'type' | 'marks' | 'difficulty' | 'text' | 'options' | 'status'> & {
  natDecimals?: number; // only the number of decimal places, never the accepted range
};

export function toPublicQuestion(q: Question): PublicQuestion {
  return {
    id: q.id,
    branch: q.branch,
    subject: q.subject,
    topic: q.topic,
    type: q.type,
    marks: q.marks,
    difficulty: q.difficulty,
    text: q.text,
    options: q.options,
    status: q.status,
    ...(q.nat ? { natDecimals: q.nat.decimals } : {}),
  };
}
