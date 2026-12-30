import { HTTP_STATUS, type ErrorCode, type Out } from './attemptService';
import { MAX_BODY_BYTES } from './rules';

export const json = (data: unknown, status = 200): Response => Response.json(data, { status });

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Turns a service result into a web response.
export function respond<T>(out: Out<T>): Response {
  return out.ok ? json(out.data) : json({ error: out.error }, HTTP_STATUS[out.error as ErrorCode]);
}

// Reads a JSON body safely: not too big, and valid JSON. An empty body is allowed only if asked for.
export async function readJson(
  req: Request,
  opts: { allowEmpty?: boolean; maxBytes?: number } = {},
): Promise<{ ok: true; value: unknown } | { ok: false; status: 400 | 413 }> {
  const max = opts.maxBytes ?? MAX_BODY_BYTES;
  const declared = Number(req.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > max) return { ok: false, status: 413 };
  const text = await req.text();
  if (new TextEncoder().encode(text).length > max) return { ok: false, status: 413 };
  if (text.trim() === '') return opts.allowEmpty ? { ok: true, value: undefined } : { ok: false, status: 400 };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400 };
  }
}

export function serverError(e: unknown): Response {
  console.error(e);
  return json({ error: 'server_error' }, 500);
}
