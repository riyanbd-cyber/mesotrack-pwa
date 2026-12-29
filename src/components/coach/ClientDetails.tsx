"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useCoach } from "@/components/coach/CoachArea";
import PaymentForm from "@/components/coach/PaymentForm";
import PaymentList from "@/components/coach/PaymentList";
import { CARD, Field, INPUT, LoadError, PRIMARY } from "@/components/ui";
import { endCoaching, getNote, saveNote, updateClient, type CoachLink } from "@/lib/coach";
import { useLoad } from "@/lib/useLoad";

export function ClientMessage({ client }: { client: CoachLink }) {
  const { page, reload } = useCoach();
  const load = useCallback(() => getNote(client.id), [client.id]);
  const { data: note, error, reload: retry } = useLoad(load);
  const router = useRouter();
  const [ending, setEnding] = useState("");

  async function end() {
    if (!window.confirm(`Stop coaching ${client.client_name}? You'll lose access to their workouts and diet straight away.`)) return;
    try {
      await endCoaching(client.id);
      await reload();
      router.push("/coach");
    } catch (e) {
      setEnding(e instanceof Error ? e.message : "That didn't work.");
    }
  }

  if (note === undefined) {
    return error ? <LoadError message={error} onRetry={() => void retry()} /> : <p className="text-sm text-muted">Loading...</p>;
  }
  return (
    <div className="flex flex-col gap-6">
      <DetailsForm client={client} note={note} currency={page.currency} onSaved={reload} />
      <button type="button" onClick={() => void end()} className="cursor-pointer self-start py-2 text-sm font-medium text-rose-300">
        Stop coaching this client
      </button>
      {ending && <p role="alert" className="text-sm text-rose-300">{ending}</p>}
    </div>
  );
}

function DetailsForm({
  client,
  note: savedNote,
  currency,
  onSaved,
}: {
  client: CoachLink;
  note: string;
  currency: string;
  onSaved: () => Promise<void>;
}) {
  const [fee, setFee] = useState(String(client.monthly_fee));
  const [message, setMessage] = useState(client.message);
  const [note, setNote] = useState(savedNote);
  const [status, setStatus] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    try {
      await updateClient(client.id, Number(fee) || 0, message.trim());
      await saveNote(client.id, note.trim());
      await onSaved();
      setStatus("Saved.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't save.");
    }
  }

  return (
    <form onSubmit={submit} onChange={() => setStatus("")} className={`${CARD} flex flex-col gap-4`}>
      <Field label={`Message to ${client.client_name}`}>
        <textarea
          rows={4} maxLength={2000} placeholder="They see this on their Coach page."
          value={message} onChange={(e) => setMessage(e.target.value)} className={INPUT}
        />
      </Field>
      <Field label="Private notes (only you see these)">
        <textarea rows={4} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} className={INPUT} />
      </Field>
      <Field label={`Monthly fee (${currency})`}>
        <input
          type="number" inputMode="decimal" min={0} max={9999999} step="0.01" required
          value={fee} onChange={(e) => setFee(e.target.value)} className={INPUT}
        />
      </Field>
      <button type="submit" disabled={status === "saving"} className={PRIMARY}>{status === "saving" ? "Saving..." : "Save"}</button>
      {status && status !== "saving" && <p role="status" className="text-sm text-muted">{status}</p>}
    </form>
  );
}

export function ClientPayments({ client }: { client: CoachLink }) {
  const { page, payments, reload } = useCoach();
  return (
    <div className="flex flex-col gap-6">
      <section className={CARD}>
        <h2 className="mb-4 text-base font-semibold">Add a payment</h2>
        <PaymentForm clients={[client]} payments={payments} onSaved={reload} />
      </section>
      <PaymentList payments={payments.filter((p) => p.link_id === client.id)} currency={page.currency} onChanged={reload} />
    </div>
  );
}
