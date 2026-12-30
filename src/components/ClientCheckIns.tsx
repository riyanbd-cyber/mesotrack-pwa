"use client";

import { useCallback, useState } from "react";
import CheckInCard from "@/components/CheckInCard";
import CheckInForm from "@/components/CheckInForm";
import { LoadError } from "@/components/ui";
import { listCheckIns, nextCheckIn, seeCheckInReplies } from "@/lib/checkins";
import { getClientDiet } from "@/lib/coach";
import { useLoad } from "@/lib/useLoad";

/** The newest weight from the diet log, to save typing it twice. */
function lastWeight(diet: Record<string, unknown>) {
  const logged = Object.entries(diet).flatMap(([key, value]) => {
    const match = key.match(/^day:(\d+):([1-7])$/);
    const kg = Number((value as { weightKg?: string } | null)?.weightKg);
    return match && kg > 0 ? [{ at: Number(match[1]) * 7 + Number(match[2]), kg }] : [];
  });
  const newest = logged.sort((a, b) => b.at - a.at)[0]?.kg ?? Number((diet.profile as { weightKg?: number } | undefined)?.weightKg);
  return newest > 0 ? String(newest) : "";
}

/** What a client sees: this week's questions, or their coach's reply. */
export default function ClientCheckIns({ linkId, uid, coach }: { linkId: string; uid: string; coach: string }) {
  const load = useCallback(async () => {
    const [checkIns, diet] = await Promise.all([listCheckIns(linkId), getClientDiet(uid).catch(() => ({}))]);
    // Only clears the "new" mark, so the reply still shows if it fails.
    if (checkIns.some((c) => c.replied_at && !c.reply_seen_at)) await seeCheckInReplies(linkId).catch(() => {});
    return { checkIns, weight: lastWeight(diet), next: nextCheckIn(checkIns[0]) };
  }, [linkId, uid]);
  const { data, error, reload } = useLoad(load);
  const [older, setOlder] = useState(false);

  if (!data) return error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>;
  const { checkIns, weight, next } = data;
  return (
    <section aria-label="Weekly check-in">
      <h2 className="mb-3 text-base font-semibold">Weekly check-in</h2>
      <div className="flex flex-col gap-3">
        {next ? (
          <p className="text-sm text-muted">
            Your next one opens on {next.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}.
          </p>
        ) : (
          <CheckInForm linkId={linkId} coach={coach} weight={weight} onSent={reload} />
        )}
        {checkIns.slice(0, older ? undefined : 1).map((c, i) => (
          <CheckInCard key={c.id} checkIn={c} before={checkIns[i + 1]} replyFrom={`${coach}'s reply`}>
            <p className="mt-4 text-sm text-muted">Sent. {coach} hasn&apos;t replied yet.</p>
          </CheckInCard>
        ))}
        {checkIns.length > 1 && !older && (
          <button type="button" onClick={() => setOlder(true)} className="cursor-pointer self-start py-2 text-sm font-medium text-muted hover:text-fg">
            Show earlier check-ins
          </button>
        )}
      </div>
    </section>
  );
}
