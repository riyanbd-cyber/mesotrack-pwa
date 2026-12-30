"use client";

import { useState } from "react";
import { CARD, Field, INPUT, PRIMARY } from "@/components/ui";
import { LENGTHS, meetLink, saveCallSettings, type CallSettings, type FreeTime } from "@/lib/calls";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ORDER = [6, 0, 1, 2, 3, 4, 5];
const pad = (n: number) => String(n).padStart(2, "0");
/** Midnight at the end of the day is 1440, which a time box shows as 00:00. */
const toText = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const toMinutes = (text: string) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5));

/** A coach's weekly free times and their Google Meet link. */
export default function CallSettingsForm({ settings, onSaved }: { settings: CallSettings | null; onSaved: () => Promise<void> }) {
  const [meet, setMeet] = useState(settings?.meet_link ?? "");
  const [minutes, setMinutes] = useState(settings?.minutes ?? 30);
  const [perMonth, setPerMonth] = useState(String(settings?.per_month ?? 2));
  const [hours, setHours] = useState<FreeTime[]>(settings?.hours ?? []);
  const [status, setStatus] = useState("");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Dhaka";

  const change = (item: FreeTime, patch: Partial<FreeTime>) => setHours((all) => all.map((h) => (h === item ? { ...h, ...patch } : h)));
  function add(d: number) {
    const last = Math.max(0, ...hours.filter((h) => h.d === d).map((h) => h.to));
    const from = last ? Math.min(last + 60, 1320) : 1080;
    setHours((all) => [...all, { d, from, to: Math.min(from + 120, 1440) }]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const link = meetLink(meet);
    if (!link) return setStatus("Paste a Google Meet link. It looks like meet.google.com/abc-defg-hij.");
    if (!hours.length) return setStatus("Add at least one day when you're free.");
    setStatus("saving");
    try {
      await saveCallSettings({ meet_link: link, minutes, per_month: Number(perMonth), timezone: zone, hours });
      setMeet(link);
      await onSaved();
      setStatus("Saved. Your clients can book these times.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't save.");
    }
  }

  return (
    <form onSubmit={submit} onChange={() => setStatus("")} className={`${CARD} flex flex-col gap-5`}>
      <div>
        <h2 className="text-base font-semibold">{settings ? "Your weekly times" : "Set up video calls"}</h2>
        <p className="mt-1 text-sm text-muted">Say when you&apos;re free each week. Your clients see those times and book one.</p>
      </div>
      <Field label="Your Google Meet link">
        <input required inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="meet.google.com/abc-defg-hij" value={meet} onChange={(e) => setMeet(e.target.value)} className={INPUT} />
      </Field>
      <p className="-mt-3 text-xs text-muted">
        Open <a href="https://meet.google.com" target="_blank" rel="noopener noreferrer" className="text-accent">Google Meet</a>, choose New meeting, then Create a meeting for later, and paste the link here. All your calls use this link, so let in one client at a time.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Length of a call">
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={INPUT}>
            {LENGTHS.map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
        </Field>
        <Field label="Calls per client a month">
          <input type="number" inputMode="numeric" required min={1} max={31} value={perMonth} onChange={(e) => setPerMonth(e.target.value)} className={INPUT} />
        </Field>
      </div>
      <ul className="divide-y divide-line">
        {ORDER.map((d) => {
          const times = hours.filter((h) => h.d === d);
          return (
            <li key={d} className="py-3">
              <div className="flex items-center justify-between">
                <span className={`text-sm font-medium ${times.length ? "" : "text-muted"}`}>{DAYS[d]}</span>
                <button type="button" onClick={() => { add(d); setStatus(""); }} aria-label={`Add a free time on ${DAYS[d]}`} className="cursor-pointer px-1 py-1 text-sm font-medium text-accent">
                  {times.length ? "Add another" : "Add time"}
                </button>
              </div>
              {times.map((h, i) => (
                <div key={i} className="mt-2 flex items-center gap-2">
                  <input type="time" required aria-label={`${DAYS[d]} from`} value={toText(h.from)} onChange={(e) => e.target.value && change(h, { from: toMinutes(e.target.value) })} className={INPUT} />
                  <span className="text-sm text-muted">to</span>
                  <input type="time" required aria-label={`${DAYS[d]} until`} value={toText(h.to)} onChange={(e) => e.target.value && change(h, { to: toMinutes(e.target.value) || 1440 })} className={INPUT} />
                  <button type="button" onClick={() => { setHours((all) => all.filter((x) => x !== h)); setStatus(""); }} aria-label={`Remove this time on ${DAYS[d]}`} className="cursor-pointer px-2 py-1 text-lg text-muted hover:text-rose-300">×</button>
                </div>
              ))}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">Times are in {zone.replaceAll("_", " ")}. Calls already booked stay as they are.</p>
      <button type="submit" disabled={status === "saving"} className={PRIMARY}>{status === "saving" ? "Saving..." : "Save"}</button>
      {status && status !== "saving" && <p role="status" className="text-sm text-muted">{status}</p>}
    </form>
  );
}
