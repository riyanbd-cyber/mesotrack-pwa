import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

async function DashboardContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth');
  }

  return (
    <main className="min-h-screen p-8 max-w-4xl mx-auto flex flex-col gap-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">MesoTrack Hub</h1>
          <p className="text-sm text-neutral-400">{user.email}</p>
        </div>
        <form action="/auth/signout" method="post">
          <button className="px-4 py-2 rounded border border-neutral-700 text-sm">
            Sign Out
          </button>
        </form>
      </header>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/app/workout"
          className="p-6 rounded-xl border border-neutral-800 hover:border-neutral-600"
        >
          <h2 className="text-xl font-semibold">Workout Tracker</h2>
          <p className="text-sm text-neutral-400 mt-1">
            7-day split, exercise slots, RIR targets, and scientific cues.
          </p>
        </Link>
        <Link
          href="/app/diet"
          className="p-6 rounded-xl border border-neutral-800 hover:border-neutral-600"
        >
          <h2 className="text-xl font-semibold">Diet & Macros</h2>
          <p className="text-sm text-neutral-400 mt-1">
            Daily protein, carbs, fats, and weighed meal logs.
          </p>
        </Link>
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<main className="min-h-screen p-8">Loading...</main>}>
      <DashboardContent />
    </Suspense>
  );
}
