"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCoach } from "@/components/coach/CoachArea";
import PictureWeeks from "@/components/checkin/PictureWeeks";
import { listCheckIns } from "@/lib/checkins";

export default function ClientPicturesPage() {
  const { id } = useParams<{ id: string }>();
  const client = useCoach().clients.find((c) => c.id === id && c.status === "active");
  const load = useCallback(() => listCheckIns(id), [id]);
  if (!client) return <p className="text-sm">This person isn&apos;t one of your current clients.</p>;
  return (
    <>
      <Link href={`/coach/clients/${id}?tab=progress`} className="text-sm text-muted hover:text-fg">‹ {client.client_name}</Link>
      <h1 className="mb-5 mt-2 text-2xl font-bold tracking-tight">Week by week</h1>
      <PictureWeeks load={load} empty={`${client.client_name}'s pictures show here after their next check-in.`} />
    </>
  );
}
