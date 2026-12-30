import Link from 'next/link';
import { getUser } from '@/lib/server/auth';

// Shows who is logged in. Reads the login cookie, so the page that uses it wraps it in <Suspense>.
export default async function UserBar() {
  let email: string | null = null;
  try {
    email = (await getUser())?.email ?? null;
  } catch {
    email = null; // Supabase is not set up (yet): behave as logged out
  }
  const link = 'inline-flex min-h-11 items-center underline';
  if (!email) {
    return (
      <div className="mb-6 text-sm">
        <Link href="/login" className={link}>
          Log in or sign up
        </Link>
      </div>
    );
  }
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-4 text-sm">
      <span className="opacity-80">Signed in as {email}</span>
      <Link href="/dashboard" className={link}>
        Your tests
      </Link>
      <form action="/auth/signout" method="post">
        <button type="submit" className={`${link} bg-transparent`}>
          Sign out
        </button>
      </form>
    </div>
  );
}
