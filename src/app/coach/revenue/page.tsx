"use client";

import { useState } from "react";
import { useCoach } from "@/components/coach/CoachArea";
import PaymentForm from "@/components/coach/PaymentForm";
import PaymentList from "@/components/coach/PaymentList";
import { CARD } from "@/components/ui";
import { isoDate, money, owedThisMonth, sum, type Payment } from "@/lib/coach";

/** The last six months, oldest first. */
function byMonth(payments: Payment[]) {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const key = isoDate(date).slice(0, 7);
    return {
      key,
      label: date.toLocaleDateString(undefined, { month: "short" }),
      total: sum(payments.filter((p) => p.paid_on.startsWith(key))),
    };
  });
}

export default function RevenuePage() {
  const { page, clients, payments, reload } = useCoach();
  const months = byMonth(payments);
  const [picked, setPicked] = useState(5);
  const max = Math.max(1, ...months.map((m) => m.total));
  const active = clients.filter((c) => c.status === "active");
  const past = clients.filter((c) => c.status === "ended" && c.started_at);
  const expected = active.reduce((total, c) => total + Number(c.monthly_fee), 0);
  const owing = active
    .map((c) => ({ ...c, due: owedThisMonth(c, payments) }))
    .filter((c) => c.due > 0);
  const cash = (n: number) => money(n, page.currency);

  return (
    <div className="flex flex-col gap-8">
      <section className={CARD}>
        <p className="text-sm text-muted">{picked === 5 ? "Received this month" : `Received in ${months[picked].label}`}</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{cash(months[picked].total)}</p>
        <p className="mt-1 text-sm text-muted">
          {cash(expected)} a month from {active.length} {active.length === 1 ? "client" : "clients"} · {cash(sum(payments))} in total
        </p>

        <div role="group" aria-label="Money received in the last six months" className="mt-6 grid grid-cols-6 gap-2">
          {months.map((m, i) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={i === picked}
              aria-label={`${m.label}: ${cash(m.total)}`}
              title={`${m.label}: ${cash(m.total)}`}
              onClick={() => setPicked(i)}
              onMouseEnter={() => setPicked(i)}
              onFocus={() => setPicked(i)}
              className="group cursor-pointer outline-none"
            >
              <span className="flex h-28 items-end justify-center border-b border-line">
                <span
                  className={`w-6 rounded-t transition-all ${i === picked ? "bg-accent" : "bg-accent/45"}`}
                  style={{ height: m.total ? `${Math.max(3, (m.total / max) * 100)}%` : 0 }}
                />
              </span>
              <span className={`mt-2 block text-xs ${i === picked ? "font-semibold text-fg" : "text-muted"}`}>{m.label}</span>
            </button>
          ))}
        </div>
      </section>

      {owing.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold">Still to collect this month</h2>
          <ul className="divide-y divide-line rounded-2xl bg-panel">
            {owing.map((c) => (
              <li key={c.id} className="flex justify-between gap-4 px-5 py-3.5 text-sm">
                <span className="truncate">{c.client_name}</span>
                <span className="shrink-0 font-semibold text-amber-300">{cash(c.due)} due</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {active.length + past.length > 0 && (
        <section className={CARD}>
          <h2 className="text-base font-semibold">Add a payment</h2>
          <p className="mb-4 mt-1 text-sm text-muted">For money you&apos;ve already received. This doesn&apos;t charge anyone.</p>
          <PaymentForm clients={[...active, ...past]} payments={payments} onSaved={reload} />
        </section>
      )}

      <section>
        <h2 className="mb-3 text-base font-semibold">Payments</h2>
        <PaymentList payments={payments} currency={page.currency} showName onChanged={reload} />
      </section>
    </div>
  );
}
