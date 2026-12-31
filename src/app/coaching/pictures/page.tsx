"use client";

import { useCallback } from "react";
import Link from "next/link";
import PictureWeeks from "@/components/checkin/PictureWeeks";
import { listMyCheckIns } from "@/lib/checkins";
import { getUserId } from "@/lib/coach";

/** A client's own pictures. They stay theirs to see and delete after coaching ends. */
export default function MyPicturesPage() {
  const load = useCallback(async () => {
    const uid = await getUserId();
    return uid ? listMyCheckIns(uid) : [];
  }, []);
  return (
    <main className="mx-auto max-w-5xl px-4 py-6">
      <Link href="/app/progress" className="text-sm text-muted hover:text-fg">‹ Progress</Link>
      <h1 className="mb-5 mt-2 text-2xl font-bold tracking-tight">Week by week</h1>
      <PictureWeeks load={load} empty="Your check-in pictures show here." canDelete />
    </main>
  );
}
