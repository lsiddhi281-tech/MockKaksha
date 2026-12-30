import { saveState } from '@/lib/server/attemptService';
import { getUser } from '@/lib/server/auth';
import { makeDeps } from '@/lib/server/deps';
import { UUID, json, readJson, respond, serverError } from '@/lib/server/http';

// Save progress while a test is running.
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!UUID.test(id)) return json({ error: 'not_found' }, 404);
    const user = await getUser();
    if (!user) return json({ error: 'unauthorized' }, 401);
    const body = await readJson(req);
    if (!body.ok) return json({ error: 'bad_request' }, body.status);
    return respond(await saveState(makeDeps(), user.id, id, body.value));
  } catch (e) {
    return serverError(e);
  }
}
