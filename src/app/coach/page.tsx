"use client";

import { useState } from "react";
import Link from "next/link";
import { useCoach } from "@/components/coach/CoachArea";
import AlertsSwitch from "@/components/AlertsSwitch";
import InviteLink from "@/components/coach/InviteLink";
import NeedsYou from "@/components/coach/NeedsYou";
import PaymentCheck from "@/components/coach/PaymentCheck";
import { CARD, INPUT, PRIMARY, SECONDARY } from "@/components/ui";
import { answerRequest, daysAgo, isoDate, money, owedThisMonth, sum } from "@/lib/coach";
import { mayCoach } from "@/lib/certificates";

export default function CoachClientsPage() {
  const { uid, page, clients, payments, claims, lastWorkouts, unread, toAnswer, certificate, needs, reload } = useCoach();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const active = clients.filter((c) => c.status === "active");
  const requests = clients.filter((c) => c.status === "requested");

  const claimFor = (id: string) => claims.find((c) => c.link_id === id);
  // Payments from people already in, or who cancelled after paying. New requests show theirs on the request.
  const toCheck = claims.flatMap((claim) => {
    const client = clients.find((c) => c.id === claim.link_id);
    return client && (client.status === "active" || client.status === "ended") ? [{ claim, client }] : [];
  });

  const month = isoDate().slice(0, 7);
  const received = sum(payments.filter((p) => p.paid_on.startsWith(month)));
  const owed = active.reduce((total, c) => total + owedThisMonth(c, payments), 0);
  const shown = active.filter((c) => c.client_name.toLowerCase().includes(search.trim().toLowerCase()));

  async function answer(id: string, accept: boolean) {
    const sent = claimFor(id);
    if (!accept && sent && !window.confirm(`They sent transaction ID ${sent.trx_id}. If that money reached you, send it back yourself. Decline them?`)) return;
    setBusy(id);
    setError("");
    try {
      await answerRequest(id, accept);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
    }
    setBusy("");
  }

  return (
    <div className="flex flex-col gap-8">
      {!mayCoach(certificate) && (
        <Link href="/coach/settings" className={`${CARD} flex items-center justify-between gap-4`}>
          <span>
            <span className="block text-sm font-semibold text-amber-300">
              {certificate !== "off" && certificate?.status === "pending" ? "We're checking your application" : "Apply to be approved"}
            </span>
            <span className="mt-0.5 block text-xs text-muted">You can take new clients once you&apos;re approved.</span>
          </span>
          <span aria-hidden="true" className="text-muted">›</span>
        </Link>
      )}
      <dl className="grid grid-cols-3 gap-2">
        {[
          ["Clients", String(active.length)],
          ["Received this month", money(received, page.currency)],
          ["Still to collect", money(owed, page.currency)],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col justify-between gap-2 rounded-2xl bg-panel p-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-lg font-bold sm:text-2xl">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-3 empty:hidden">
        <NeedsYou needs={needs} />
        {active.length > 0 && <AlertsSwitch showOff text="Get an alert on this phone when a client sends a cheat meal" />}
      </div>

      {requests.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold">New requests</h2>
          <ul className="flex flex-col gap-3">
            {requests.map((r) => (
              <li key={r.id} className={CARD}>
                <p className="font-semibold">{r.client_name}</p>
                {r.goal && <p className="mt-1 text-sm text-muted">{r.goal}</p>}
                {r.contact && <p className="mt-1 text-sm text-muted">{r.contact}</p>}
                {claimFor(r.id) ? (
                  <>
                    <PaymentCheck key={claimFor(r.id)!.id} claim={claimFor(r.id)!} joining />
                    <button type="button" disabled={busy === r.id} onClick={() => void answer(r.id, false)} className="mt-2 w-full cursor-pointer py-2 text-sm font-medium text-muted hover:text-fg">
                      Decline this person
                    </button>
                  </>
                ) : (
                  <>
                    {Number(r.monthly_fee) > 0 && <p className="mt-3 text-sm text-amber-300">No payment to check yet</p>}
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <button type="button" disabled={busy === r.id} onClick={() => void answer(r.id, true)} className={PRIMARY}>
                        Accept
                      </button>
                      <button type="button" disabled={busy === r.id} onClick={() => void answer(r.id, false)} className={SECONDARY}>
                        Decline
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
          {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
        </section>
      )}

      {toCheck.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-semibold">Payments to check</h2>
          <ul className="flex flex-col gap-3">
            {toCheck.map(({ claim, client }) => (
              <li key={claim.id} className={CARD}>
                <p className="font-semibold">{client.client_name}</p>
                {client.status === "ended" && <p className="mt-1 text-sm text-muted">No longer with you. {client.contact}</p>}
                <PaymentCheck claim={claim} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-base font-semibold">Your clients</h2>
        {active.length > 8 && (
          <input
            type="search"
            aria-label="Find a client"
            placeholder="Find a client"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${INPUT} mb-3`}
          />
        )}
        {active.length === 0 ? (
          <p className="text-sm text-muted">No clients yet.{mayCoach(certificate) && " Send someone your invite link to get started."}</p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl bg-panel">
            {shown.map((c) => {
              const due = owedThisMonth(c, payments);
              return (
                <li key={c.id}>
                  <Link href={`/coach/clients/${c.id}`} className="flex items-center justify-between gap-4 px-5 py-4">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{c.client_name}</span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {toAnswer.includes(c.id) && <span className="font-semibold text-accent">Check-in to answer · </span>}
                        {unread[c.id] > 0 && <span className="font-semibold text-accent">{unread[c.id]} new · </span>}
                        {daysAgo(lastWorkouts[c.client_id])}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3 text-xs">
                      {Number(c.monthly_fee) > 0 && (
                        <span className={due > 0 ? "text-amber-300" : "text-muted"}>
                          {due > 0 ? `${money(due, page.currency)} due` : "Paid"}
                        </span>
                      )}
                      <span aria-hidden="true" className="text-base text-muted">›</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {mayCoach(certificate) && <section className={CARD}>
        <h2 className="text-base font-semibold">Invite a client</h2>
        <p className="mb-4 mt-1 text-sm text-muted">They open this link, sign in and ask to join. You accept them here.</p>
        <InviteLink coachId={uid} />
      </section>}
    </div>
  );
}
