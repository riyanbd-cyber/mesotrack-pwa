'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function AppHubPage() {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/auth?mode=login');
  }

  return (
    <main className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#070a09] px-4 py-6 text-white sm:px-8 sm:py-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(16,185,129,0.14),transparent_60%)]"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <span className="text-base font-semibold tracking-tight sm:text-lg">
          MesoTrack Hub
        </span>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <Link
            href="/app?checkin=1"
            className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 sm:text-sm"
          >
            + Fasted Check-In
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="cursor-pointer rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-white/75 transition hover:border-white/20 hover:text-white sm:text-sm"
          >
            Sign Out
          </button>
        </div>
      </header>

      <section className="relative z-10 mx-auto my-auto w-full max-w-sm py-10 sm:max-w-md">
        <div className="rounded-3xl border border-white/10 bg-[#0c110f]/90 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:p-7">
          <div className="flex flex-col gap-3">
            <Link
              href="/app/workout"
              className="flex items-center justify-center rounded-2xl bg-emerald-500 px-5 py-4 text-base font-semibold text-emerald-950 shadow-[0_0_28px_rgba(16,185,129,0.28)] transition hover:bg-emerald-400 active:scale-[0.99]"
            >
              Workout
            </Link>

            <Link
              href="/app/diet"
              className="flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4 text-base font-semibold text-white transition hover:border-white/20 hover:bg-white/[0.08] active:scale-[0.99]"
            >
              Diet &amp; Macros
            </Link>

            <Link
              href="/coaching"
              className="flex items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15/[0.06] px-5 py-4 text-base font-semibold text-emerald-200 transition hover:border-emerald-500/30 hover:bg-emerald-500/15 active:scale-[0.99]"
            >
              Hire a Coach
            </Link>
          </div>
        </div>
      </section>

      <div className="h-2" />
    </main>
  );
}
