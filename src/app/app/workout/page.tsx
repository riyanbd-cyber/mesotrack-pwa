import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import WorkoutClient from './WorkoutClient';

async function WorkoutGate() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth');
  return <WorkoutClient userId={user.id} />;
}

export default function WorkoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen p-6 text-sm text-emerald-200">Loading workout tracker...</div>}>
      <WorkoutGate />
    </Suspense>
  );
}
