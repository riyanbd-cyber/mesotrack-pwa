"use client";

import { useCallback } from "react";
import Link from "next/link";
import { CARD } from "@/components/ui";
import { listCheckIns, nextCheckIn } from "@/lib/checkins";
import { getMyCoachLink } from "@/lib/coach";
import { useLoad } from "@/lib/useLoad";

/** On Today, for people with a coach: a reply to read, or this week's check-in to send. */
export default function CheckInReminder({ userId }: { userId: string }) {
  const load = useCallback(async () => {
    const link = await getMyCoachLink(userId);
    if (link?.status !== "active") return null;
    const checkIns = await listCheckIns(link.id);
    if (checkIns.some((c) => c.replied_at && !c.reply_seen_at)) return "reply";
    return nextCheckIn(link.checkin_day, checkIns[0]) ? null : "due";
  }, [userId]);
  const { data } = useLoad(load);
  if (!data) return null;
  return (
    <Link href="/coaching" className={`${CARD} flex items-center justify-between gap-4`}>
      <span>
        <span className="block text-base font-semibold">{data === "reply" ? "Your coach replied" : "Check-in day"}</span>
        <span className="mt-0.5 block text-sm text-muted">
          {data === "reply" ? "Read their feedback on your check-in." : "Your weight and four pictures, before you eat."}
        </span>
      </span>
      <span aria-hidden="true" className="text-muted">›</span>
    </Link>
  );
}
