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
      className="relative min-h-screen w-full overflow-hidden bg-[#09090b] text-zinc-100"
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
      <div className="relative z-10 mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-7 px-4 py-6 sm:gap-10 sm:px-6 sm:py-10 lg:grid-cols-2 lg:gap-16 lg:px-10">
        <section className="order-2 flex flex-col justify-center lg:order-1">
          <Link
            href="/"
            className="mb-4 inline-flex w-fit items-center gap-2.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300 backdrop-blur-sm transition hover:border-emerald-400/40 lg:mb-8"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
            Meso &amp; Diet
          </Link>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.06]">
            Earn every gram of tissue.{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Lock the session.
            </span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-zinc-400 sm:text-base">
            Mesocycle programming, anatomical fasted check-ins, and precision macro tracking—built for serious lifters and coaches.
          </p>
          <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3 lg:mt-8 lg:max-w-lg">
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5 backdrop-blur-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">Mesocycle</p>
              <p className="mt-1 text-xs text-zinc-300">RIR 1–2 Overload</p>
            </div>
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5 backdrop-blur-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">Check-Ins</p>
              <p className="mt-1 text-xs text-zinc-300">Ghost Overlay Cam</p>
            </div>
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5 backdrop-blur-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">Nutrition</p>
              <p className="mt-1 text-xs text-zinc-300">BD Staple Precision</p>
            </div>
          </div>
        </section>
        <section className="relative order-1 flex w-full justify-center lg:order-2 lg:justify-end">
          <div className="pointer-events-none absolute -inset-2 rounded-3xl bg-emerald-500/15 blur-2xl lg:hidden" />
          <div className="relative w-full max-w-md rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-8">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  {mode === 'signup' ? 'Create account' : 'Welcome back'}
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  {mode === 'signup' ? 'Start tracking your next mesocycle.' : 'Sign in to your training & check-in hub.'}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-sm font-bold text-emerald-400">M</div>
            </div>
            <div className="mb-6 grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-900/80 p-1">
              <button type="button" onClick={() => { setMode('login'); setMessage(null); }} className={`rounded-lg py-2 text-xs font-semibold transition ${mode === 'login' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-400'}`}>Log In</button>
              <button type="button" onClick={() => { setMode('signup'); setMessage(null); }} className={`rounded-lg py-2 text-xs font-semibold transition ${mode === 'signup' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-400'}`}>Sign Up</button>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500/70" />
              <div className="relative">
                <input type={showPassword ? 'text' : 'password'} required placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2.5 pr-14 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500/70" />
                <button type="button" onClick={() => setShowPassword((p) => !p)} className="absolute right-3 top-2.5 text-[11px] font-medium text-zinc-400 hover:text-emerald-400">{showPassword ? 'Hide' : 'Show'}</button>
              </div>
              <button type="submit" disabled={loading} className="mt-1 rounded-xl bg-emerald-400 py-2.5 text-sm font-semibold text-zinc-950 shadow-[0_0_24px_rgba(52,211,153,0.28)] transition hover:bg-emerald-300 disabled:opacity-50">
                {loading ? 'Working...' : mode === 'signup' ? 'Create Account' : 'Enter Workspace →'}
              </button>
              {message && <p className={`rounded-lg border px-3 py-2 text-xs ${isError ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}>{message}</p>}
            </form>
            <p className="mt-6 text-center text-[11px] text-zinc-500">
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
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#09090b] text-sm text-zinc-400">Loading...</main>}>
      <AuthForm />
    </Suspense>
  );
}
