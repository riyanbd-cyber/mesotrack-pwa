"use client";

import { useState } from "react";
import { useCoach } from "@/components/coach/CoachArea";
import { CARD, Field, INPUT, PRIMARY, SECONDARY } from "@/components/ui";
import { isExpired, submitCertificate, type Kind } from "@/lib/certificates";
import { CONTACT_EMAIL } from "@/lib/contact";
import { shrinkPhoto } from "@/lib/shrinkPhoto";

const date = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const WAYS: { id: Kind; title: string; text: string }[] = [
  { id: "certificate", title: "I have a certificate", text: "A coaching or nutrition certificate" },
  { id: "athlete", title: "I'm an international athlete", text: "No certificate, but you've competed internationally" },
  { id: "self", title: "I'm self-taught", text: "Tell us about yourself and we'll talk to you" },
];
const WORDS = {
  certificate: { title: "Certificate name, such as Certified Personal Trainer", issuer: "Who gave it, such as ACE, NASM or ISSA", photo: "Photo of the certificate" },
  athlete: { title: "Your best result, such as Bronze, 74 kg", issuer: "Event and year, such as South Asian Games 2019", photo: "Photo of the medal certificate or result" },
};

/** Where a coach stands with their approval, and the form to apply. */
export default function CertificateForm() {
  const { certificate, reload } = useCoach();
  const saved = certificate === "off" ? null : certificate;
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>(saved?.kind ?? "certificate");
  const [title, setTitle] = useState(saved?.title ?? "");
  const [issuer, setIssuer] = useState(saved?.issuer ?? "");
  const [number, setNumber] = useState(saved?.number ?? "");
  const [link, setLink] = useState(saved?.link ?? "");
  const [details, setDetails] = useState(saved?.details ?? "");
  const [contact, setContact] = useState(saved?.contact ?? "");
  const [expires, setExpires] = useState("");
  const [photo, setPhoto] = useState("");
  const [status, setStatus] = useState("");
  if (certificate === "off") return null;

  const expired = saved ? isExpired(saved) : false;
  const approved = saved?.status === "approved" && !expired;
  const showForm = open || !saved || saved.status === "rejected" || expired;
  const self = kind === "self";

  async function pick(file: File | undefined) {
    setStatus("");
    setPhoto("");
    if (!file) return;
    try {
      setPhoto(await shrinkPhoto(file, 1600, 0.75));
    } catch {
      setStatus("We couldn't open that picture. Use a photo or a screenshot.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!self && !photo) return setStatus("Add a photo as proof.");
    const typed = link.trim().replace(/^http:/i, "https:");
    const url = typed && !/^https:/i.test(typed) ? `https://${typed}` : typed.replace(/^https:/i, "https:");
    setStatus("saving");
    try {
      await submitCertificate(
        self
          ? { kind, details, contact, title: "", issuer: "", number: "", link: url, expires_on: null }
          : { kind, details: "", contact: "", title, issuer, number: kind === "certificate" ? number : "", link: url, expires_on: (kind === "certificate" && expires) || null },
        self ? "" : photo
      );
      setPhoto("");
      setOpen(false);
      setStatus("");
      await reload();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't send it.");
    }
  }

  return (
    <section className={`${CARD} mb-8`}>
      <h2 className="text-base font-semibold">Coach approval</h2>
      {!saved && <p className="mt-1 text-sm text-muted">Every coach here is approved by us first. Pick what fits you, and once we&apos;ve said yes you can take clients.</p>}
      {saved?.status === "pending" && (
        <p className="mt-1 text-sm text-amber-300">
          {saved.kind === "self" ? `We'll contact you on ${saved.contact} to talk. You can take clients once you're approved.` : "We're checking it. You can take clients once you're approved."}
        </p>
      )}
      {saved?.status === "rejected" && (
        <p className="mt-1 text-sm text-amber-300">We couldn&apos;t approve you yet.{saved.reason && ` ${saved.reason}`} You can apply again below.</p>
      )}
      {saved?.status === "approved" && (
        <p className={`mt-1 text-sm ${expired ? "text-amber-300" : "text-accent"}`}>
          {expired ? `Your certificate expired on ${date(saved.expires_on!)}. Send your new one to take clients again.` : `You're approved.${saved.expires_on ? ` Your certificate is valid until ${date(saved.expires_on)}.` : ""}`}
        </p>
      )}
      {saved?.title && !showForm && <p className="mt-3 text-sm">{saved.title}<span className="block text-xs text-muted">{saved.issuer}</span></p>}
      {!showForm ? (
        <button type="button" onClick={() => setOpen(true)} className={`${SECONDARY} mt-4 w-full`}>{approved ? "Send something new" : "Change my application"}</button>
      ) : (
        <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
          {approved && <p className="text-xs text-amber-300">New clients can&apos;t join while we check the new one. Your current clients stay with you.</p>}
          <div role="radiogroup" aria-label="How you qualify" className="flex flex-col gap-2">
            {WAYS.map((way) => (
              <label key={way.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${kind === way.id ? "border-accent bg-accent/10" : "border-line"}`}>
                <input
                  type="radio" name="kind" checked={kind === way.id} className="h-4 w-4 shrink-0 accent-accent"
                  onChange={() => { setKind(way.id); setStatus(""); setPhoto(""); }}
                />
                <span>
                  <span className="block text-sm font-medium">{way.title}</span>
                  <span className="block text-xs text-muted">{way.text}</span>
                </span>
              </label>
            ))}
          </div>
          {kind === "self" ? (
            <>
              <Field label="Your experience: how long you've trained, who you've coached, and their results">
                <textarea required minLength={20} maxLength={1500} rows={5} value={details} onChange={(e) => setDetails(e.target.value)} className={INPUT} />
              </Field>
              <Field label="WhatsApp or phone number, so we can talk">
                <input required minLength={5} maxLength={120} value={contact} onChange={(e) => setContact(e.target.value)} className={INPUT} />
              </Field>
            </>
          ) : (
            <>
              <Field label={WORDS[kind].title}>
                <input required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={INPUT} />
              </Field>
              <Field label={WORDS[kind].issuer}>
                <input required minLength={2} maxLength={120} value={issuer} onChange={(e) => setIssuer(e.target.value)} className={INPUT} />
              </Field>
              <Field label={WORDS[kind].photo}>
                <input
                  key={kind} type="file" accept="image/*" onChange={(e) => void pick(e.target.files?.[0])}
                  className={`${INPUT} file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-sm file:text-fg`}
                />
              </Field>
              {photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`data:image/jpeg;base64,${photo}`} alt="Your proof" className="max-h-60 self-start rounded-xl" />
              )}
            </>
          )}
          {kind === "certificate" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Number (optional)">
                <input maxLength={80} value={number} onChange={(e) => setNumber(e.target.value)} className={INPUT} />
              </Field>
              <Field label="Expiry date (if any)">
                <input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className={INPUT} />
              </Field>
            </div>
          )}
          <Field label={self ? "Instagram, Facebook or website (optional)" : "Link to check it online (optional)"}>
            <input inputMode="url" autoCapitalize="none" maxLength={290} value={link} onChange={(e) => setLink(e.target.value)} className={INPUT} />
          </Field>
          <p className="text-xs text-muted">
            {self
              ? <>Only we see this. You can also write to <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent">{CONTACT_EMAIL}</a>.</>
              : "Only we see the photo, and it's deleted after the check. Clients see the first two lines."}
          </p>
          <button type="submit" disabled={status === "saving"} className={PRIMARY}>{status === "saving" ? "Sending..." : "Apply"}</button>
          {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
        </form>
      )}
    </section>
  );
}
