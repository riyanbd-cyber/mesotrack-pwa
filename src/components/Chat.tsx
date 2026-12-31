"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CARD, INPUT, LoadError } from "@/components/ui";
import { listMessages, readMessages, sendMessage } from "@/lib/coach";
import { useLoad } from "@/lib/useLoad";

const CHECK_EVERY_MS = 10_000;

/** The conversation between a coach and one client. New messages show up while it's open. */
export default function Chat({ linkId, uid, name, start = "", onSent }: {
  linkId: string; uid: string; name: string;
  /** A message to begin with, which can be changed before sending. */
  start?: string;
  onSent?: () => void;
}) {
  const load = useCallback(async () => {
    const messages = await listMessages(linkId);
    // Only clears the "new" mark, so the messages still show if it fails.
    if (messages.some((m) => m.sender_id !== uid)) await readMessages(linkId).catch(() => {});
    return messages;
  }, [linkId, uid]);
  const { data: messages, error, reload } = useLoad(load);
  const [text, setText] = useState(start);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible") void reload();
    };
    const timer = setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [reload]);

  const newest = messages?.at(-1)?.id;
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [newest]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setProblem("");
    try {
      await sendMessage(linkId, text.trim());
      setText("");
      onSent?.();
      await reload();
    } catch {
      setProblem("That didn't send. Check your connection and try again.");
    }
    setSending(false);
  }

  if (!messages) {
    return error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>;
  }
  return (
    <section aria-label={`Chat with ${name}`} className={CARD}>
      {messages.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Say hello to {name}.</p>
      ) : (
        <ul ref={list} tabIndex={0} aria-label="Messages" className="flex max-h-96 flex-col gap-2 overflow-y-auto">
          {messages.map((m) => {
            const mine = m.sender_id === uid;
            return (
              <li key={m.id} className={`max-w-[85%] ${mine ? "self-end text-right" : "self-start"}`}>
                <span className="sr-only">{mine ? "You" : name}: </span>
                <p className={`whitespace-pre-line break-words rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed ${mine ? "bg-accent text-ink" : "bg-field"}`}>
                  {m.body}
                </p>
                <time dateTime={m.created_at} className="mt-1 block px-1 text-[11px] text-muted">
                  {new Date(m.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                </time>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={send} className="mt-4 flex items-end gap-2">
        <textarea
          rows={1} maxLength={2000} aria-label={`Message ${name}`} placeholder="Write a message"
          value={text} onChange={(e) => setText(e.target.value)} className={`${INPUT} field-sizing-content max-h-40 resize-none`}
        />
        <button type="submit" disabled={!text.trim() || sending} className="shrink-0 cursor-pointer rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-ink disabled:cursor-default disabled:opacity-40">
          Send
        </button>
      </form>
      {problem && <p role="alert" className="mt-3 text-sm text-rose-300">{problem}</p>}
    </section>
  );
}
