"use client";

import { useCallback, useState } from "react";
import CallCard from "@/components/calls/CallCard";
import SlotPicker from "@/components/calls/SlotPicker";
import { CARD, Field, INPUT, LoadError, PRIMARY, SECONDARY } from "@/components/ui";
import { bookCall, dayOf, getCallSettings, getSlots, isNews, listCalls, seeCalls, timeOf } from "@/lib/calls";
import { useLoad } from "@/lib/useLoad";
import { useNow } from "@/lib/useNow";

/** Where a client sees when their coach is free, books a call and joins it. */
export default function ClientCalls({ linkId, coachId, uid, coach }: { linkId: string; coachId: string; uid: string; coach: string }) {
  const load = useCallback(async () => {
    const settings = await getCallSettings(coachId);
    if (!settings || settings === "off") return { settings: null, slots: [], calls: [] };
    const [slots, calls] = await Promise.all([getSlots(coachId), listCalls()]);
    const mine = calls.filter((c) => c.link_id === linkId);
    // Only clears the "new" mark, so the calls still show if it fails.
    if (mine.some((c) => isNews(c, uid))) await seeCalls().catch(() => {});
    return { settings, slots, calls: mine };
  }, [coachId, linkId, uid]);
  const { data, error, reload } = useLoad(load);
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState("");
  const [topic, setTopic] = useState("");
  const [status, setStatus] = useState("");

  if (!data) return error ? <LoadError message={error} onRetry={() => void reload()} /> : null;
  const { settings, slots, calls } = data;
  if (!settings) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    try {
      await bookCall(linkId, picked, topic);
      setOpen(false);
      setTopic("");
      setStatus("");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't book it.");
    }
    setPicked("");
    await reload();
  }

  return (
    <section aria-label="Video calls">
      <h2 className="mb-3 text-base font-semibold">Video calls</h2>
      <div className="flex flex-col gap-3">
        {calls.map((c) => <CallCard key={c.id} call={c} uid={uid} withName={coach} meet={settings.meet_link} onChanged={reload} />)}
        {!open ? (
          <div className={CARD}>
            <p className="text-sm text-muted">
              Talk with {coach} about training, food, sleep, stress or motivation. {settings.minutes} minutes, up to {settings.per_month} {settings.per_month === 1 ? "call" : "calls"} a month.
            </p>
            <button type="button" onClick={() => { setOpen(true); setStatus(""); }} className={`${calls.some((c) => c.status === "booked") ? SECONDARY : PRIMARY} mt-4 w-full`}>Book a call</button>
          </div>
        ) : (
          <form onSubmit={submit} className={`${CARD} flex flex-col gap-4`}>
            {slots.length === 0 ? <p className="text-sm">{coach} has no times in the next two weeks. Send them a message below.</p> : (
              <>
                <SlotPicker slots={slots} picked={picked} onPick={(s) => { setPicked(s.starts_at); setStatus(""); }} />
                <p className="text-xs text-muted">Times are in your own time zone.</p>
              </>
            )}
            {picked && (
              <>
                <Field label="What would you like to talk about? (optional)">
                  <textarea rows={2} maxLength={300} value={topic} onChange={(e) => setTopic(e.target.value)} className={INPUT} />
                </Field>
                <p className="text-xs leading-relaxed text-muted">
                  Coaches aren&apos;t doctors or therapists. For an illness, an injury or a mental health problem, see a professional. If you&apos;re in danger, call your emergency number (999 in Bangladesh).
                </p>
                <button type="submit" disabled={status === "saving"} className={PRIMARY}>
                  {status === "saving" ? "Booking..." : `Book ${dayOf(picked, now)}, ${timeOf(picked)}`}
                </button>
              </>
            )}
            {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
            <button type="button" onClick={() => { setOpen(false); setPicked(""); }} className="cursor-pointer py-1 text-sm font-medium text-muted hover:text-fg">Close</button>
          </form>
        )}
      </div>
    </section>
  );
}
