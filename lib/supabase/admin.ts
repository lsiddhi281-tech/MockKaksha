import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { supabaseSecretKey, supabaseUrl } from './env';

// The all-powerful database client. It must never run in the browser: 'server-only' makes the build
// fail if any browser code ever imports this file. Always check the logged-in user before using it.
export function createSupabaseAdmin() {
  return createClient(supabaseUrl(), supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
