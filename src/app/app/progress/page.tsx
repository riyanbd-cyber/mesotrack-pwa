"use client";

import Link from "next/link";
import PicturesLink from "@/components/checkin/PicturesLink";
import ProgressView from "@/components/ProgressView";
import { LoadError, PRIMARY } from "@/components/ui";
import { listMyCheckIns } from "@/lib/checkins";
import { getProgress, getUserId } from "@/lib/coach";
import { useLoad } from "@/lib/useLoad";

async function load() {
  const uid = await getUserId();
  if (!uid) return { progress: null, pictures: 0 };
  // The link to the pictures is an extra, so the page still opens without it.
  const [progress, checkIns] = await Promise.all([getProgress(uid), listMyCheckIns(uid).catch(() => [])]);
  return { progress, pictures: checkIns.filter((c) => c.photos).length };
}

export default function ProgressPage() {
  const { data, error, reload } = useLoad(load);
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Progress</h1>
      {data?.progress ? (
        <div className="flex flex-col gap-8">
          {data.pictures > 0 && <PicturesLink href="/coaching/pictures" weeks={data.pictures} />}
          <ProgressView {...data.progress} />
        </div>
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
