import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import WorkoutClient from './WorkoutClient';

async function WorkoutContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/auth');
  }

  return (
    <main className="min-h-screen p-6 sm:p-8 max-w-5xl mx-auto flex flex-col gap-6">
      <header className="flex items-center justify-between">
        <div>
          <Link href="/app" className="text-xs text-neutral-400 hover:text-white">
            ← Back to Hub
          </Link>
          <h1 className="text-3xl font-bold mt-1">Workout Tracker</h1>
        </div>
      </header>
      <WorkoutClient userId={user.id} />
    </main>
  );
}

export default function WorkoutPage() {
  return (
    <Suspense fallback={<main className="min-h-screen p-8">Loading workout tracker...</main>}>
      <WorkoutContent />
    </Suspense>
  );
}
