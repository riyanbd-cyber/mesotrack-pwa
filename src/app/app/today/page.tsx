import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TodayClient from './TodayClient';

async function TodayGate() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth');
  return <TodayClient userId={user.id} />;
}

export default function TodayPage() {
  return (
    <Suspense fallback={<div className="min-h-screen p-6 text-sm text-fg">Loading...</div>}>
      <TodayGate />
    </Suspense>
  );
}
