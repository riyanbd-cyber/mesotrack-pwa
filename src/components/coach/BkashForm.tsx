"use client";

import { useCallback, useState } from "react";
import { CARD, Field, INPUT, LoadError, PRIMARY } from "@/components/ui";
import { bkashNumber, getMyBkash, saveBkash } from "@/lib/coach";
import { useLoad } from "@/lib/useLoad";

export default function BkashForm({ uid }: { uid: string }) {
  const load = useCallback(() => getMyBkash(uid), [uid]);
  const { data, error, reload } = useLoad(load);
  const [typed, setTyped] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = (typed ?? data ?? "").trim();
    const number = text ? bkashNumber(text) : "";
    if (number === null) return setStatus("That isn't a bKash number. It should look like 01712345678.");
    setStatus("saving");
    try {
      await saveBkash(uid, number);
      setTyped(number);
      setStatus(number ? "Saved. New clients will see this number." : "Saved. bKash is off.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't save.");
    }
  }

  if (data === undefined) return error ? <div className="mt-8"><LoadError message={error} onRetry={() => void reload()} /></div> : null;
  return (
    <form onSubmit={submit} className={`${CARD} mt-8 flex flex-col gap-4`}>
      <div>
        <h2 className="text-base font-semibold">Get paid with bKash</h2>
        <p className="mt-1 text-sm text-muted">
          Clients send your fee to this number and enter the transaction ID. You check it before you accept them.
        </p>
      </div>
      <Field label="Your personal bKash number">
        <input
          type="tel" inputMode="tel" autoComplete="off" maxLength={20} placeholder="01XXXXXXXXX"
          value={typed ?? data} onChange={(e) => { setTyped(e.target.value); setStatus(""); }} className={INPUT}
        />
      </Field>
      <p className="-mt-2 text-xs text-muted">Only signed-in people who open your page can see it. Leave it empty to turn bKash off.</p>
      <button type="submit" disabled={status === "saving"} className={PRIMARY}>{status === "saving" ? "Saving..." : "Save number"}</button>
      {status && status !== "saving" && <p role="status" className="text-sm text-muted">{status}</p>}
    </form>
  );
}
