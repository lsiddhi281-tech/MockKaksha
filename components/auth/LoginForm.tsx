'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { safeNext } from '@/lib/safeNext';
import { createSupabaseBrowser } from '@/lib/supabase/browser';

function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'The email or password is wrong.';
  if (m.includes('already registered')) return 'This email already has an account. Try logging in instead.';
  if (m.includes('email not confirmed')) return 'Please confirm your email first: open the link we sent you.';
  if (m.includes('password')) return message;
  return message;
}

export default function LoginForm() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (mode === 'signup' && password.length < 8) {
      setError('Please use a password of at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      const supabase = createSupabaseBrowser();
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) {
          setError(friendly(err.message));
          return;
        }
        router.replace(next);
        router.refresh();
      } else {
        const { data, error: err } = await supabase.auth.signUp({ email: email.trim(), password });
        if (err) {
          setError(friendly(err.message));
          return;
        }
        if (data.session) {
          router.replace(next);
          router.refresh();
        } else {
          setNotice('Almost done. We sent you an email: open the link in it to confirm your account, then log in.');
        }
      }
    } catch {
      setError('Login is not set up yet. Please try again later.');
    } finally {
      setBusy(false);
    }
  };

  const field = 'w-full rounded border p-3 text-gray-900';
  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-semibold">
          Email
        </label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-semibold">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          required
          minLength={mode === 'signup' ? 8 : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={field}
        />
      </div>

      {error && (
        <p role="alert" className="rounded bg-red-100 p-3 text-sm text-red-950">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded bg-blue-100 p-3 text-sm text-blue-950">
          {notice}
        </p>
      )}

      <button type="submit" disabled={busy} className="min-h-11 w-full rounded bg-blue-700 px-4 font-semibold text-white disabled:opacity-40">
        {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
      </button>
      <button
        type="button"
        onClick={() => {
          setMode(mode === 'login' ? 'signup' : 'login');
          setError(null);
          setNotice(null);
        }}
        className="min-h-11 w-full rounded border px-4 text-sm"
      >
        {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Log in'}
      </button>
    </form>
  );
}
