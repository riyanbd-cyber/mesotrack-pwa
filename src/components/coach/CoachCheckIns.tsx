"use client";

import { useCallback, useState } from "react";
import CheckInCard from "@/components/CheckInCard";
import PicturesLink from "@/components/checkin/PicturesLink";
import { INPUT, LoadError, PRIMARY } from "@/components/ui";
import { listCheckIns, replyToCheckIn, setCheckInDay, WEEKDAYS } from "@/lib/checkins";
import { useLoad } from "@/lib/useLoad";

/** A client's check-ins, with a place for the coach to answer. */
export default function CoachCheckIns({ linkId, client, day, onChanged }: { linkId: string; client: string; day: number | null | undefined; onChanged: () => Promise<void> }) {
  const load = useCallback(() => listCheckIns(linkId), [linkId]);
  const { data, error, reload } = useLoad(load);
  const [older, setOlder] = useState(false);
  const pictures = data?.filter((c) => c.photos).length ?? 0;

  return (
    <section aria-label="Weekly check-ins">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold">Weekly check-ins</h2>
        <CheckInDay linkId={linkId} day={day} onChanged={onChanged} />
      </div>
      {!data ? (
        error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>
      ) : data.length === 0 ? (
        <p className="text-sm text-muted">None yet. {client} sends a fasted weight and four pictures each week from their Coach page.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {pictures > 0 && <PicturesLink href={`/coach/clients/${linkId}/pictures`} weeks={pictures} />}
          {data.slice(0, older ? undefined : 1).map((c, i) => (
            <CheckInCard key={c.id} checkIn={c} before={data[i + 1]} replyFrom="Your reply">
              <Reply id={c.id} client={client} onSent={async () => { await reload(); await onChanged(); }} />
            </CheckInCard>
          ))}
          {data.length > 1 && !older && (
            <button type="button" onClick={() => setOlder(true)} className="cursor-pointer self-start py-2 text-sm font-medium text-muted hover:text-fg">
              Show earlier check-ins
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** Which day this client checks in. */
function CheckInDay({ linkId, day, onChanged }: { linkId: string; day: number | null | undefined; onChanged: () => Promise<void> }) {
  const [picked, setPicked] = useState(day ?? null);
  const [status, setStatus] = useState("");

  async function pick(next: number | null) {
    const before = picked;
    setPicked(next);
    setStatus("saving");
    try {
      await setCheckInDay(linkId, next);
      setStatus("Saved");
      await onChanged();
    } catch {
      setPicked(before);
      setStatus("Couldn't save the day.");
    }
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <span role="status" className="text-xs text-muted">{status !== "saving" && status}</span>
      <select
        aria-label="Check-in day" value={picked ?? ""} disabled={status === "saving"} onChange={(e) => void pick(e.target.value === "" ? null : Number(e.target.value))}
        className="cursor-pointer rounded-full bg-field px-3 py-2 text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-accent"
      >
        <option value="">Any day</option>
        {WEEKDAYS.map((name, i) => <option key={name} value={i}>{name}</option>)}
      </select>
    </div>
  );
}

function Reply({ id, client, onSent }: { id: string; client: string; onSent: () => Promise<void> }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setStatus("saving");
    try {
      await replyToCheckIn(id, text.trim());
      await onSent();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't send your reply.");
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
      <textarea
        rows={3} maxLength={2000} aria-label={`Reply to ${client}`} placeholder="What to keep doing, and what to change this week"
        value={text} onChange={(e) => setText(e.target.value)} className={INPUT}
      />
      <button type="submit" disabled={!text.trim() || status === "saving"} className={PRIMARY}>{status === "saving" ? "Sending..." : "Send feedback"}</button>
      {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
    </form>
  );
}
