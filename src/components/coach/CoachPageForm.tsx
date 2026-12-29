"use client";

import { useState } from "react";
import { Field, INPUT, PRIMARY } from "@/components/ui";
import { CURRENCIES, saveCoachPage, type CoachPage } from "@/lib/coach";

export default function CoachPageForm({
  uid,
  page,
  onSaved,
}: {
  uid: string;
  page?: CoachPage;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(page?.name ?? "");
  const [headline, setHeadline] = useState(page?.headline ?? "");
  const [bio, setBio] = useState(page?.bio ?? "");
  const [fee, setFee] = useState(page ? String(page.monthly_fee) : "");
  const [currency, setCurrency] = useState(page?.currency ?? "BDT");
  const [accepting, setAccepting] = useState(page?.accepting ?? true);
  const [status, setStatus] = useState<"" | "saving" | "saved" | string>("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    try {
      await saveCoachPage(
        uid,
        { name: name.trim(), headline: headline.trim(), bio: bio.trim(), monthly_fee: Number(fee) || 0, currency, accepting },
        !page
      );
      await onSaved();
      setStatus("saved");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't save.");
    }
  }

  return (
    <form onSubmit={submit} onChange={() => setStatus("")} className="flex flex-col gap-4">
      <Field label="Your name">
        <input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
      </Field>
      <Field label="What you help with">
        <input
          maxLength={120}
          placeholder="Fat loss while keeping strength"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          className={INPUT}
        />
      </Field>
      <Field label="About you">
        <textarea rows={4} maxLength={1000} value={bio} onChange={(e) => setBio(e.target.value)} className={INPUT} />
      </Field>
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <Field label="Monthly fee">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            max={9999999}
            step="0.01"
            required
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Currency">
          <select value={currency} disabled={Boolean(page)} onChange={(e) => setCurrency(e.target.value)} className={`${INPUT} disabled:opacity-60`}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
      </div>
      {!page && <p className="-mt-2 text-xs text-muted">You can&apos;t change the currency later.</p>}
      <label className="flex cursor-pointer items-center gap-3 py-1 text-sm">
        <input type="checkbox" checked={accepting} onChange={(e) => setAccepting(e.target.checked)} className="h-5 w-5 accent-accent" />
        Taking new clients
      </label>
      <button type="submit" disabled={status === "saving"} className={PRIMARY}>
        {status === "saving" ? "Saving..." : page ? "Save" : "Create my coach page"}
      </button>
      {status && status !== "saving" && (
        <p role="status" className={`text-sm ${status === "saved" ? "text-accent" : "text-rose-300"}`}>
          {status === "saved" ? "Saved." : status}
        </p>
      )}
    </form>
  );
}
