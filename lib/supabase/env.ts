import { cleanSupabaseKey, cleanSupabaseUrl } from './clean';

// Settings for Supabase, read from environment variables (see .env.example).
// Supabase has renamed its keys over time, so both names are accepted for each.

export function supabaseUrl(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!v) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL');
  return cleanSupabaseUrl(v);
}

export function supabasePublicKey(): string {
  const v = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!v) throw new Error('Missing NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)');
  return cleanSupabaseKey(v);
}

// The powerful key. Server only: it can read and write everything.
export function supabaseSecretKey(): string {
  const v = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!v) throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY)');
  return cleanSupabaseKey(v);
}
