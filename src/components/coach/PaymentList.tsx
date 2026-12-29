"use client";

import { useState } from "react";
import { deletePayment, money, type Payment } from "@/lib/coach";

export default function PaymentList({
  payments,
  currency,
  showName,
  onChanged,
}: {
  payments: Payment[];
  currency: string;
  showName?: boolean;
  onChanged: () => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(20);

  async function remove(p: Payment) {
    if (!window.confirm(`Delete the ${money(p.amount, currency)} payment from ${p.client_name}? This can't be undone.`)) return;
    setError("");
    try {
      await deletePayment(p.id);
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete it.");
    }
  }

  if (!payments.length) return <p className="text-sm text-muted">No payments recorded yet.</p>;
  return (
    <>
      <ul className="divide-y divide-line rounded-2xl bg-panel">
        {payments.slice(0, limit).map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 py-3 pl-5 pr-2">
            <span className="min-w-0">
              {showName && <span className="block truncate text-sm font-medium">{p.client_name}</span>}
              <span className="block truncate text-xs text-muted">
                {/* Noon keeps the date the same in every time zone. */}
                {new Date(`${p.paid_on}T12:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                {p.note && ` · ${p.note}`}
              </span>
            </span>
            <span className="flex shrink-0 items-center text-sm font-semibold tabular-nums-ui">
              {money(p.amount, currency)}
              <button
                type="button"
                aria-label={`Delete payment from ${p.client_name}`}
                onClick={() => void remove(p)}
                className="cursor-pointer px-3 py-2 text-lg font-normal text-muted hover:text-rose-300"
              >
                ×
              </button>
            </span>
          </li>
        ))}
      </ul>
      {payments.length > limit && (
        <button type="button" onClick={() => setLimit((n) => n + 50)} className="mt-3 cursor-pointer py-2 text-sm font-medium text-muted hover:text-fg">
          Show more
        </button>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
    </>
  );
}
