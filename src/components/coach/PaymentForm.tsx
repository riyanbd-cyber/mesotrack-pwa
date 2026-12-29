"use client";

import { useState } from "react";
import { Field, INPUT, PRIMARY } from "@/components/ui";
import { addPayment, isoDate, owedThisMonth, type CoachLink, type Payment } from "@/lib/coach";

/** Records money the coach already received. Nothing is charged. */
export default function PaymentForm({
  clients,
  payments,
  onSaved,
}: {
  clients: CoachLink[];
  payments: Payment[];
  onSaved: () => Promise<void>;
}) {
  const [linkId, setLinkId] = useState(clients[0]?.id ?? "");
  const [amount, setAmount] = useState<string | null>(null);
  const [date, setDate] = useState(() => isoDate());
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const link = clients.find((c) => c.id === linkId) ?? clients[0];
  if (!link) return null;
  // Starts with what's still owed; typing replaces it.
  const value = amount ?? String(owedThisMonth(link, payments) || Number(link.monthly_fee) || "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    try {
      await addPayment(link, Number(value), date, note.trim());
      setAmount(null);
      setNote("");
      await onSaved();
      setStatus("Payment added.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't save.");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {clients.length > 1 && (
        <Field label="Client">
          <select
            value={link.id}
            onChange={(e) => {
              setLinkId(e.target.value);
              setAmount(null);
            }}
            className={INPUT}
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.client_name}</option>
            ))}
          </select>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount received">
          <input
            type="number"
            inputMode="decimal"
            min={0.01}
            max={9999999}
            step="0.01"
            required
            value={value}
            onChange={(e) => setAmount(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="Date">
          <input type="date" required value={date} max={isoDate()} onChange={(e) => setDate(e.target.value)} className={INPUT} />
        </Field>
      </div>
      <Field label="Note (optional)">
        <input maxLength={200} placeholder="bKash, cash, bank..." value={note} onChange={(e) => setNote(e.target.value)} className={INPUT} />
      </Field>
      <button type="submit" disabled={status === "saving"} className={PRIMARY}>
        {status === "saving" ? "Saving..." : "Add payment"}
      </button>
      {status && status !== "saving" && <p role="status" className="text-sm text-muted">{status}</p>}
    </form>
  );
}
