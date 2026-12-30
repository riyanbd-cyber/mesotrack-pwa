"use client";

import { useState } from "react";
import { CARD, PRIMARY } from "@/components/ui";
import { canJoin, cancelCall, dayOf, googleCalendarLink, isNews, timeOf, type Call } from "@/lib/calls";
import { useNow } from "@/lib/useNow";

/** One call, with the button that opens Google Meet. */
export default function CallCard({ call, uid, withName, meet, onChanged }: {
  call: Call;
  uid: string;
  /** The other person. */
  withName: string;
  meet: string;
  onChanged: () => Promise<void>;
}) {
  const now = useNow();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancelled = call.status === "cancelled";

  async function cancel() {
    if (!window.confirm(`Cancel the call with ${withName}? They'll see it on their Coach page.`)) return;
    setBusy(true);
    setError("");
    try {
      await cancelCall(call.id);
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
    }
    setBusy(false);
  }

  return (
    <li className={`${CARD} list-none`}>
      <p className={`font-semibold ${cancelled ? "text-muted line-through" : ""}`}>
        {dayOf(call.starts_at, now)}, {timeOf(call.starts_at)} – {timeOf(call.ends_at)}
      </p>
      <p className="mt-0.5 text-sm text-muted">
        {isNews(call, uid) && !cancelled && <span className="font-semibold text-accent">New · </span>}
        {cancelled ? `Cancelled${call.cancelled_by === uid ? " by you" : ` by ${withName}`}` : `With ${withName}`}
      </p>
      {call.topic && !cancelled && <p className="mt-2 whitespace-pre-line break-words text-sm">{call.topic}</p>}
      {!cancelled && (
        <>
          {meet && (canJoin(call, now) ? (
            <a href={meet} target="_blank" rel="noopener noreferrer" className={`${PRIMARY} mt-4 block`}>Join on Google Meet</a>
          ) : (
            <p className="mt-4 rounded-xl bg-field px-4 py-3 text-center text-sm text-muted">The Join button opens 10 minutes before</p>
          ))}
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium">
            <a href={googleCalendarLink(call, `Coaching call with ${withName}`, meet)} target="_blank" rel="noopener noreferrer" className="py-1 text-accent">Add to Google Calendar</a>
            <a href={`/api/calls/${call.id}`} className="py-1 text-accent">Other calendar</a>
            {Date.parse(call.starts_at) > now && (
              <button type="button" disabled={busy} onClick={() => void cancel()} className="cursor-pointer py-1 text-rose-300">Cancel call</button>
            )}
          </div>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
    </li>
  );
}
