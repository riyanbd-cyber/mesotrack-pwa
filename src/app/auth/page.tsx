'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Logo from '@/components/Logo';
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
    params.get('error') ? { text: "That didn't work. The link may have expired, or sign-in was cancelled. Please try again.", error: true } : null
  );
  const [loading, setLoading] = useState(false);

  function switchTo(nextMode: Mode) {
    setMode(nextMode);
    setMessage(null);
  }

  async function withGoogle() {
    setLoading(true);
    setMessage(null);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await createClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    // On success the browser is already leaving for Google.
    if (error) {
      setMessage({ text: "Couldn't open Google. Please try again.", error: true });
      setLoading(false);
    }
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
      {mode !== 'forgot' && (
        <>
          <button
            type="button"
            disabled={loading}
            onClick={() => void withGoogle()}
            className="flex cursor-pointer items-center justify-center gap-3 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#1f1f1f] hover:bg-white/90 disabled:opacity-60"
          >
            <GoogleLogo />
            Continue with Google
          </button>
          <p className="flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or</p>
        </>
      )}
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

function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function AuthPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-5 py-6">
      <Link href="/" className="self-start"><Logo /></Link>
      <div className="flex flex-1 flex-col justify-center pb-16">
        <Suspense fallback={<p className="text-sm text-muted">Loading...</p>}>
          <AuthForm />
        </Suspense>
      </div>
    </main>
  );
}
