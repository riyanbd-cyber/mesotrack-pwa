'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Field, INPUT, PRIMARY } from '@/components/ui';
import { safeNext } from '@/lib/safeNext';
import { createClient } from '@/lib/supabase/client';

type Mode = 'login' | 'signup' | 'forgot';

const TEXT: Record<Mode, { title: string; button: string }> = {
  login: { title: 'Welcome back', button: 'Sign in' },
  signup: { title: 'Create your account', button: 'Create account' },
  forgot: { title: 'Reset your password', button: 'Email me a link' },
};

function AuthForm() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get('next'));
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(
    params.get('error') ? { text: 'That link has expired or was already used. Please try again.', error: true } : null
  );
  const [loading, setLoading] = useState(false);

  function switchTo(nextMode: Mode) {
    setMode(nextMode);
    setMessage(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    const { auth } = createClient();
    const callback = (path: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(path)}`;

    try {
      if (mode === 'forgot') {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: callback('/app/profile/password') });
        if (error) throw error;
        setMessage({ text: 'If that email has an account, a reset link is on its way.', error: false });
      } else {
        const { data, error } =
          mode === 'signup'
            ? await auth.signUp({ email, password, options: { emailRedirectTo: callback(next) } })
            : await auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.session) {
          router.push(next);
          router.refresh();
          return;
        }
        setMessage({ text: 'Check your email to confirm your account.', error: false });
      }
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Something went wrong. Please try again.', error: true });
    }
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h1 className="mb-3 text-3xl font-bold tracking-tight">{TEXT[mode].title}</h1>
      <Field label="Email">
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT} />
      </Field>
      {mode !== 'forgot' && (
        <Field label="Password">
          <span className="relative block">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={mode === 'signup' ? 8 : undefined}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${INPUT} pr-16`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute inset-y-0 right-0 cursor-pointer px-4 text-xs font-medium text-muted hover:text-fg"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </span>
        </Field>
      )}
      {mode === 'signup' && <p className="-mt-2 text-xs text-muted">At least 8 characters. By signing up you agree to our <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.</p>}
      <button type="submit" disabled={loading} className={`${PRIMARY} mt-1`}>
        {loading ? 'One moment...' : TEXT[mode].button}
      </button>
      {message && (
        <p role={message.error ? 'alert' : 'status'} className={`text-sm ${message.error ? 'text-rose-300' : 'text-accent'}`}>
          {message.text}
        </p>
      )}
      <div className="mt-3 flex justify-between text-sm text-muted">
        <button type="button" onClick={() => switchTo(mode === 'login' ? 'signup' : 'login')} className="cursor-pointer hover:text-fg">
          {mode === 'login' ? 'Create an account' : 'Sign in instead'}
        </button>
        {mode === 'login' && (
          <button type="button" onClick={() => switchTo('forgot')} className="cursor-pointer hover:text-fg">Forgot password?</button>
        )}
      </div>
    </form>
  );
}

export default function AuthPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 py-6">
      <Link href="/" className="text-sm font-semibold tracking-tight">Meso &amp; Diet</Link>
      <div className="flex flex-1 flex-col justify-center pb-16">
        <Suspense fallback={<p className="text-sm text-muted">Loading...</p>}>
          <AuthForm />
        </Suspense>
      </div>
    </main>
  );
}
