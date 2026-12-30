"use client";

import { useState } from "react";
import { CARD, Field, INPUT, PRIMARY } from "@/components/ui";
import { SCALES, sendCheckIn } from "@/lib/checkins";

type Scores = Record<(typeof SCALES)[number]["key"], number>;

export default function CheckInForm({ linkId, coach, weight, onSent }: { linkId: string; coach: string; weight: string; onSent: () => Promise<void> }) {
  const [kg, setKg] = useState(weight);
  const [scores, setScores] = useState<Partial<Scores>>({});
  const [pain, setPain] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (SCALES.some((s) => !scores[s.key])) return setStatus("Please pick a number for each question.");
    setStatus("saving");
    try {
      await sendCheckIn(linkId, { ...(scores as Scores), weight_kg: kg ? Number(kg) : null, pain: pain.trim(), note: note.trim() });
      await onSent();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't send your check-in.");
    }
  }

  return (
    <form onSubmit={submit} className={`${CARD} flex flex-col gap-5`}>
      <p className="text-sm text-muted">Tell {coach} how your week went. It takes a minute.</p>
      <Field label="Weight this week (kg)">
        <input type="number" inputMode="decimal" min={20} max={400} step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} className={INPUT} />
      </Field>
      {SCALES.map(({ key, label, low, high }) => (
        <fieldset key={key}>
          <legend className="text-sm font-medium">{label}</legend>
          <div className="mt-2 grid grid-cols-5 gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={scores[key] === n}
                aria-label={`${n}${n === 1 ? `, ${low}` : n === 5 ? `, ${high}` : ""}`}
                onClick={() => {
                  setScores((s) => ({ ...s, [key]: n }));
                  setStatus("");
                }}
                className={`h-11 cursor-pointer rounded-xl text-sm font-semibold ${scores[key] === n ? "bg-accent text-ink" : "bg-field text-muted hover:text-fg"}`}
              >
                {n}
              </button>
            ))}
          </div>
          <div aria-hidden="true" className="mt-1.5 flex justify-between text-xs text-muted">
            <span>{low}</span>
            <span>{high}</span>
          </div>
        </fieldset>
      ))}
      <Field label="Any pain or injury? (optional)">
        <input maxLength={500} value={pain} onChange={(e) => setPain(e.target.value)} className={INPUT} />
      </Field>
      <Field label="What went well, and what was hard? (optional)">
        <textarea rows={3} maxLength={1500} value={note} onChange={(e) => setNote(e.target.value)} className={INPUT} />
      </Field>
      <button type="submit" disabled={status === "saving"} className={PRIMARY}>{status === "saving" ? "Sending..." : "Send check-in"}</button>
      {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
    </form>
  );
}
