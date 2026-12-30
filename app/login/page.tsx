import Link from 'next/link';
import { Suspense } from 'react';
import LoginForm from '@/components/auth/LoginForm';

export default function LoginPage() {
  return (
    <main className="mx-auto max-w-md space-y-4 p-4 md:p-6">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm underline">
        ← Home
      </Link>
      <h1 className="text-2xl font-bold">Log in or sign up</h1>
      <p className="text-sm opacity-80">An account saves your tests, so you can resume them on any device and see your progress.</p>
      <Suspense fallback={<p>Loading…</p>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
