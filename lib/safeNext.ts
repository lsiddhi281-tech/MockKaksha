// After logging in we send the student back to where they were. The address comes from the web
// address, so only plain paths on our own site are allowed (no other websites).
export function safeNext(next: string | null | undefined, fallback = '/dashboard'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return fallback;
  try {
    const u = new URL(next, 'http://localhost');
    if (u.origin !== 'http://localhost') return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
