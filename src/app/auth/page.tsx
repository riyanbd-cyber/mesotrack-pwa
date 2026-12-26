'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

function AuthForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [spot, setSpot] = useState({ x: -500, y: -500 });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setIsError(false);

    const supabase = createClient();
    const origin = window.location.origin;

    if (mode === 'signup') {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${origin}/auth/callback` },
      });
      setIsError(Boolean(error));
      setMessage(error ? error.message : 'Check your email to confirm your account.');
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setIsError(true);
        setMessage(error.message);
      } else {
        router.push('/app');
        router.refresh();
      }
    }
    setLoading(false);
  }

  return (
    <main
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setSpot({ x: e.clientX - r.left, y: e.clientY - r.top });
      }}
      onMouseLeave={() => setSpot({ x: -500, y: -500 })}
      className="relative min-h-screen w-full overflow-hidden bg-[#09090b] text-emerald-200"
    >
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />
      <div className="pointer-events-none fixed -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-emerald-500/15 blur-[140px]" />
      <div className="pointer-events-none fixed -right-32 bottom-0 h-[420px] w-[420px] rounded-full bg-emerald-400/10 blur-[130px]" />
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(460px circle at ${spot.x}px ${spot.y}px, rgba(16,185,129,0.11), transparent 70%)`,
        }}
      />
      <div className="relative z-10 mx-auto flex min-h-screen max-w-md items-center justify-center px-4 py-8">
        <section className="relative flex w-full justify-center">
          <div className="pointer-events-none absolute -inset-2 rounded-3xl bg-emerald-500/15 blur-2xl lg:hidden" />
          <div className="relative w-full max-w-md rounded-2xl border border-emerald-500/30 bg-emerald-500/15 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-8">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  {mode === 'signup' ? 'Create account' : 'Welcome back'}
                </h2>
                <p className="mt-1 text-xs text-emerald-200">
                  {mode === 'signup' ? 'Start tracking your next mesocycle.' : 'Sign in to your training & check-in hub.'}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-sm font-bold text-emerald-400">M</div>
            </div>
            <div className="mb-6 grid grid-cols-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 p-1">
              <button type="button" onClick={() => { setMode('login'); setMessage(null); }} className={`rounded-lg py-2 text-xs font-semibold transition ${mode === 'login' ? 'bg-emerald-500/15 text-white shadow-sm' : 'text-emerald-200'}`}>Log In</button>
              <button type="button" onClick={() => { setMode('signup'); setMessage(null); }} className={`rounded-lg py-2 text-xs font-semibold transition ${mode === 'signup' ? 'bg-emerald-500/15 text-white shadow-sm' : 'text-emerald-200'}`}>Sign Up</button>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2.5 text-sm text-emerald-200 placeholder-zinc-500 outline-none focus:border-emerald-500/70" />
              <div className="relative">
                <input type={showPassword ? 'text' : 'password'} required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2.5 pr-14 text-sm text-emerald-200 placeholder-zinc-500 outline-none focus:border-emerald-500/70" />
                <button type="button" onClick={() => setShowPassword((p) => !p)} className="absolute right-3 top-2.5 text-[11px] font-medium text-emerald-200 hover:text-emerald-400">{showPassword ? 'Hide' : 'Show'}</button>
              </div>
              <button type="submit" disabled={loading} className="mt-1 rounded-xl bg-emerald-400 py-2.5 text-sm font-semibold text-emerald-200 shadow-[0_0_24px_rgba(52,211,153,0.28)] transition hover:bg-emerald-300 disabled:opacity-50">
                {loading ? 'Working...' : mode === 'signup' ? 'Create Account' : 'Enter Workspace →'}
              </button>
              {message && <p className={`rounded-lg border px-3 py-2 text-xs ${isError ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-200' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}>{message}</p>}
            </form>
            <p className="mt-6 text-center text-[11px] text-emerald-200">
              {mode === 'signup' ? 'Already have an account? ' : 'New to Meso & Diet? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signup' ? 'login' : 'signup');
                  setMessage(null);
                }}
                className="font-medium text-emerald-400 transition hover:text-emerald-300 hover:underline"
              >
                {mode === 'signup' ? 'Log in' : 'Create one free'}
              </button>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#09090b] text-sm text-emerald-200">Loading...</main>}>
      <AuthForm />
    </Suspense>
  );
}
