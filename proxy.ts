import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { cleanSupabaseKey, cleanSupabaseUrl } from '@/lib/supabase/clean';

// Runs before pages load. Its only job is to keep the login cookie fresh: Supabase login tokens
// expire after a while, and only code like this can renew them on the way to a page.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next(); // Supabase is not set up yet: do nothing

  let response = NextResponse.next({ request });
  const supabase = createServerClient(cleanSupabaseUrl(url), cleanSupabaseKey(key), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  await supabase.auth.getUser(); // renews the cookie if needed
  return response;
}

export const config = {
  // Pages only: not the API (which checks login itself), static files or images.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
};
