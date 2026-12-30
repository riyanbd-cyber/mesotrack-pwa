"use client";

import { useState } from "react";
import { useCoach } from "@/components/coach/CoachArea";
import { PRIMARY, SECONDARY } from "@/components/ui";
import { answerPayment, money, type Claim } from "@/lib/coach";

/** A transaction ID for the coach to look up in their own bKash app. */
export default function PaymentCheck({ claim, joining = false }: { claim: Claim; joining?: boolean }) {
  const { page, reload } = useCoach();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function answer(received: boolean) {
    if (!received && !window.confirm(`Tell them you couldn't find ${claim.trx_id}? They'll be asked to check it and send it again.`)) return;
    setBusy(true);
    setError("");
    try {
      await answerPayment(claim.id, received);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
    }
    setBusy(false);
  }

  return (
    <div className="mt-4">
      <div className="rounded-xl bg-field px-4 py-3">
        <p className="text-xs text-muted">bKash transaction ID</p>
        <p className="mt-0.5 select-all font-mono text-lg font-bold tracking-wide">{claim.trx_id}</p>
        <p className="mt-1 text-xs text-muted">
          Should be {money(claim.amount, page.currency)} · sent{" "}
          {new Date(claim.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
        </p>
      </div>
      <p className="mt-2 text-xs text-muted">Find this ID in your bKash app and check the amount first.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={() => void answer(true)} className={PRIMARY}>
          {joining ? "Paid, accept" : "Received"}
        </button>
        <button type="button" disabled={busy} onClick={() => void answer(false)} className={SECONDARY}>Not found</button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
    </div>
  );
}
