"use client";

import Link from "next/link";
import ProgressView from "@/components/ProgressView";
import { LoadError, PRIMARY } from "@/components/ui";
import { getProgress, getUserId } from "@/lib/coach";
import { useLoad } from "@/lib/useLoad";

async function load() {
  const uid = await getUserId();
  return { uid, progress: uid ? await getProgress(uid) : null };
}

export default function ProgressPage() {
  const { data, error, reload } = useLoad(load);
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Progress</h1>
      {data?.progress ? (
        <ProgressView {...data.progress} />
      ) : data ? (
        <>
          <p className="mb-6 text-sm text-muted">Sign in to see your weight, best lifts and past workouts.</p>
          <Link href="/auth?mode=login&next=/app/progress" className={`${PRIMARY} block`}>Sign in</Link>
        </>
      ) : error ? (
        <LoadError message={error} onRetry={() => void reload()} />
      ) : (
        <p className="text-sm text-muted">Loading...</p>
      )}
    </main>
  );
}
