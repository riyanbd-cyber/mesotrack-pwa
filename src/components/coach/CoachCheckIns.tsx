"use client";

import { useCallback, useState } from "react";
import CheckInCard from "@/components/CheckInCard";
import { INPUT, LoadError, PRIMARY } from "@/components/ui";
import { listCheckIns, replyToCheckIn } from "@/lib/checkins";
import { useLoad } from "@/lib/useLoad";

/** A client's check-ins, with a place for the coach to answer. */
export default function CoachCheckIns({ linkId, client, onReplied }: { linkId: string; client: string; onReplied: () => Promise<void> }) {
  const load = useCallback(() => listCheckIns(linkId), [linkId]);
  const { data, error, reload } = useLoad(load);
  const [older, setOlder] = useState(false);

  return (
    <section aria-label="Weekly check-ins">
      <h2 className="mb-3 text-base font-semibold">Weekly check-ins</h2>
      {!data ? (
        error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>
      ) : data.length === 0 ? (
        <p className="text-sm text-muted">None yet. {client} can send one each week from their Coach page.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {data.slice(0, older ? undefined : 1).map((c, i) => (
            <CheckInCard key={c.id} checkIn={c} before={data[i + 1]} replyFrom="Your reply">
              <Reply id={c.id} client={client} onSent={async () => { await reload(); await onReplied(); }} />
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
