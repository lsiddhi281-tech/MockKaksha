import { getReview } from '@/lib/server/attemptService';
import { getUser } from '@/lib/server/auth';
import { makeDeps } from '@/lib/server/deps';
import { UUID, json, respond, serverError } from '@/lib/server/http';

// The finished test with answers and explanations. Refused while the test is still running.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!UUID.test(id)) return json({ error: 'not_found' }, 404);
    const user = await getUser();
    if (!user) return json({ error: 'unauthorized' }, 401);
    return respond(await getReview(makeDeps(), user.id, id));
  } catch (e) {
    return serverError(e);
  }
}
