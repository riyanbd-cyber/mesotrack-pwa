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

  const [{ data: exercises }, { data: schedules }] = await Promise.all([
    supabase.from('exercises').select('*').order('name'),
    supabase
      .from('workout_schedules')
      .select(
        `
        id, name, is_active,
        schedule_days (
          id, schedule_id, day_index, day_type, title, notes,
          routine_slots (
            id, schedule_day_id, exercise_id, sort_order, rest_seconds, cue_override,
            prescribed_sets (
              id, routine_slot_id, set_number, set_type, target_reps_min, target_reps_max, target_load, target_rir
            )
          )
        )
      `
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ]);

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
      <WorkoutClient
        userId={user.id}
        initialExercises={exercises ?? []}
        initialSchedules={schedules ?? []}
      />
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
