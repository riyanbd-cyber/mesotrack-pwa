"use client";

import { useCallback } from "react";
import Link from "next/link";
import { CARD } from "@/components/ui";
import { canJoin, dayOf, isNews, listCalls, timeOf } from "@/lib/calls";
import { useLoad } from "@/lib/useLoad";
import { useNow } from "@/lib/useNow";

/** On Today, for coaches and clients: news about a call, or the next one. */
export default function CallReminder({ userId }: { userId: string }) {
  const load = useCallback(() => listCalls(), []);
  const { data } = useLoad(load);
  const now = useNow();
  const left = (data ?? []).filter((c) => Date.parse(c.ends_at) > now);
  const news = left.find((c) => isNews(c, userId));
  const next = left.find((c) => c.status === "booked");
  const call = next && canJoin(next, now) ? next : news ?? next;
  if (!call) return null;
  const title = call.status === "cancelled" ? "A video call was cancelled" : canJoin(call, now) ? "Your video call is ready to join" : call === news ? "New video call booked" : "Your next video call";
  return (
    <Link href={call.coach_id === userId ? "/coach/calls" : "/coaching"} className={`${CARD} flex items-center justify-between gap-4`}>
      <span>
        <span className="block text-base font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{dayOf(call.starts_at, now)}, {timeOf(call.starts_at)}</span>
      </span>
      <span aria-hidden="true" className="text-muted">›</span>
    </Link>
  );
}
