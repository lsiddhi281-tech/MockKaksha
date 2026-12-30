import { connection } from 'next/server';
import { createSupabaseServer } from '../supabase/server';

export interface AuthedUser {
  id: string;
  email: string | null;
}

// Who is logged in? Asks Supabase to check the login cookie, so a forged cookie does not work.
export async function getUser(): Promise<AuthedUser | null> {
  // Checking a login needs a real visitor (and the Supabase library reads the clock while doing it).
  // This line stops Next.js from running it while it prepares pages in advance.
  await connection();
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? null };
}