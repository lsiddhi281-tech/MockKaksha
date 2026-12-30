import { addErrorReport } from '@/lib/server/attemptService';
import { getUser } from '@/lib/server/auth';
import { makeDeps } from '@/lib/server/deps';
import { json, readJson, respond, serverError } from '@/lib/server/http';

// "Report an error" on a question.
export async function POST(req: Request) {
  try {
    const user = await getUser();
    if (!user) return json({ error: 'unauthorized' }, 401);
    const body = await readJson(req);
    if (!body.ok) return json({ error: 'bad_request' }, body.status);
    return respond(await addErrorReport(makeDeps(), user.id, body.value));
  } catch (e) {
    return serverError(e);
  }
}
