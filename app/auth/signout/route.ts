import { NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase/server';

// Log out, then go to the home page. Used by a form button, so it works without JavaScript.
export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServer();
    await supabase.auth.signOut();
  } catch {
    // nothing to sign out of
  }
  return NextResponse.redirect(new URL('/', request.url), { status: 303 });
}
