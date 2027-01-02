"use client";

import { useState } from "react";
import Link from "next/link";
import { CARD, Field, INPUT, PRIMARY } from "@/components/ui";
import { getUserId, isSiteAdmin, listFeedback, sendFeedback } from "@/lib/coach";
import { CONTACT_EMAIL } from "@/lib/contact";
import { useLoad } from "@/lib/useLoad";

async function load() {
  const uid = await getUserId();
  // Only the site owner can read what people sent.
  const messages = uid && (await isSiteAdmin()) ? await listFeedback() : null;
  return { uid, messages };
}

export default function FeedbackPage() {
  const { data } = useLoad(load);
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<"" | "sending" | "sent">("");
  const [problem, setProblem] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setProblem("");
    try {
      await sendFeedback(body.trim());
      setBody("");
      setStatus("sent");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That didn't send.");
      setStatus("");
    }
  }

  const mail = `mailto:${CONTACT_EMAIL}?subject=Feedback&body=${encodeURIComponent(body)}`;
  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Link href="/app/profile" className="text-sm text-muted hover:text-fg">‹ Profile</Link>
      <h1 className="mb-2 mt-2 text-2xl font-bold tracking-tight">Send feedback</h1>
      <p className="mb-5 text-sm text-muted">What&apos;s wrong, confusing or missing? We read every message and may reply by email.</p>
      {data && !data.uid ? (
        <Link href="/auth?mode=login&next=/app/feedback" className={`${PRIMARY} block`}>Sign in to send feedback</Link>
      ) : status === "sent" ? (
        <div role="status" className={CARD}>
          <p className="font-semibold text-accent">Thank you! Your message was sent.</p>
          <button type="button" onClick={() => setStatus("")} className="mt-3 cursor-pointer text-sm font-medium">Send another</button>
        </div>
      ) : (
        <form onSubmit={submit} className={`${CARD} flex flex-col gap-4`}>
          <Field label="Your message">
            <textarea required rows={5} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} className={INPUT} />
          </Field>
          <button type="submit" disabled={!body.trim() || status === "sending"} className={PRIMARY}>
            {status === "sending" ? "Sending..." : "Send"}
          </button>
          {problem && (
            <p role="alert" className="text-sm text-rose-300">
              {problem} Try again, or <a href={mail} className="underline">email it to us</a>.
            </p>
          )}
        </form>
      )}
      {data?.messages && (
        <section className="mt-10">
          <h2 className="mb-3 text-base font-semibold">What people sent</h2>
          {data.messages.length === 0 && <p className="text-sm text-muted">Nothing yet.</p>}
          <ul className="flex flex-col gap-2">
            {data.messages.map((m) => (
              <li key={m.id} className={CARD}>
                {!m.seen_at && <p className="mb-1 text-xs font-semibold text-accent">New</p>}
                <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
                <p className="mt-2 text-xs text-muted">
                  <a href={`mailto:${m.email}`} className="hover:text-fg">{m.email}</a> · {new Date(m.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
