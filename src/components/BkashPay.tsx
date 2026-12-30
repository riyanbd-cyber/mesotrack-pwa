"use client";

import { useState } from "react";
import { Field, INPUT, SECONDARY } from "@/components/ui";

/** How to pay a coach with bKash, and where to put the transaction ID. The money never passes through this app. */
export default function BkashPay({ number, amount, trx, onTrx }: {
  number: string;
  amount: string;
  trx: string;
  onTrx: (value: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-line p-4">
      <div>
        <p className="text-sm font-semibold">1. Send {amount} with bKash</p>
        <p className="mt-1 text-xs text-muted">In your bKash app, choose Send Money to this personal number.</p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="select-all text-xl font-bold tabular-nums-ui">{number}</span>
          <button type="button" onClick={() => void copy()} className={SECONDARY}>{copied ? "Copied" : "Copy"}</button>
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">2. Enter the transaction ID</p>
        <Field label="The TrxID bKash shows after you pay">
          <input
            required
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            pattern="\s*[A-Za-z0-9]{10}\s*"
            title="10 letters and numbers"
            placeholder="10 letters and numbers"
            value={trx}
            onChange={(e) => onTrx(e.target.value.toUpperCase())}
            className={INPUT}
          />
        </Field>
      </div>
    </div>
  );
}
