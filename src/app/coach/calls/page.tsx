"use client";

import { useCallback, useState } from "react";
import CallCard from "@/components/calls/CallCard";
import CallSettingsForm from "@/components/calls/CallSettingsForm";
import SlotPicker from "@/components/calls/SlotPicker";
import { useCoach } from "@/components/coach/CoachArea";
import { CARD, LoadError } from "@/components/ui";
import { getCallSettings, getSlots, isNews, listCalls, seeCalls, setBusy, type Slot } from "@/lib/calls";
import { useLoad } from "@/lib/useLoad";

export default function CoachCallsPage() {
  const { uid, clients, reload: reloadCoach } = useCoach();
  const load = useCallback(async () => {
    const settings = await getCallSettings(uid);
    if (!settings || settings === "off") return { settings, slots: [], calls: [] };
    const [slots, calls] = await Promise.all([getSlots(uid), listCalls()]);
    const mine = calls.filter((c) => c.coach_id === uid);
    // Only clears the "new" mark, so the calls still show if it fails.
    if (mine.some((c) => isNews(c, uid))) await seeCalls().then(reloadCoach).catch(() => {});
    return { settings, slots, calls: mine };
  }, [uid, reloadCoach]);
  const { data, error, reload } = useLoad(load);
  const [problem, setProblem] = useState("");

  if (!data) return error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>;
  const { settings, slots, calls } = data;
  if (settings === "off") return <p className="text-sm text-muted">Video calls aren&apos;t switched on yet. The site owner needs to run their setup file in Supabase.</p>;

  async function toggle(slot: Slot) {
    setProblem("");
    try {
      await setBusy(slot.starts_at, slot.state === "free");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That didn't work.");
    }
    await reload();
  }

  return (
    <div className="flex flex-col gap-8">
      {settings && (
        <>
          <section>
            <h2 className="mb-3 text-base font-semibold">Booked calls</h2>
            {calls.length === 0 ? <p className="text-sm text-muted">No calls booked yet.</p> : (
              <ul className="flex flex-col gap-3">
                {calls.map((c) => (
                  <CallCard
                    key={c.id} call={c} uid={uid} meet={settings.meet_link} onChanged={reload}
                    withName={clients.find((x) => x.id === c.link_id)?.client_name ?? "your client"}
                  />
                ))}
              </ul>
            )}
          </section>
          {slots.length > 0 && (
            <section>
              <h2 className="text-base font-semibold">Next two weeks</h2>
              <p className="mb-3 mt-1 text-sm text-muted">Something came up? Tap a free time to mark it busy. Tap again to open it.</p>
              <div className={CARD}><SlotPicker slots={slots} coach onPick={(s) => void toggle(s)} /></div>
              {problem && <p role="alert" className="mt-3 text-sm text-rose-300">{problem}</p>}
            </section>
          )}
        </>
      )}
      <CallSettingsForm settings={settings} onSaved={reload} />
    </div>
  );
}
