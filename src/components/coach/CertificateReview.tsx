"use client";

import { useState } from "react";
import { CARD, Field, INPUT, PRIMARY, SECONDARY } from "@/components/ui";
import { getCertificatePhoto, isExpired, reviewCertificate, type SentCertificate } from "@/lib/certificates";

/** For the site owner: look at one application, then approve it or send it back. */
export default function CertificateReview({ certificate: c, onDone }: { certificate: SentCertificate; onDone: () => Promise<void> }) {
  const [photo, setPhoto] = useState("");
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState("");
  const busy = status === "busy";
  const approved = c.status === "approved";

  async function run(work: () => Promise<void>) {
    setStatus("busy");
    try {
      await work();
      setStatus("");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "That didn't work.");
    }
  }
  const decide = (approve: boolean) => run(async () => {
    await reviewCertificate(c, approve, reason);
    await onDone();
  });

  return (
    <div className={CARD}>
      <p className="font-semibold">{c.name}</p>
      <p className="truncate text-xs text-muted">{c.email}</p>
      <p className="mt-3 text-xs font-medium text-accent">{{ certificate: "Certificate", athlete: "International athlete", self: "Self-taught" }[c.kind]}</p>
      {c.title && <p className="mt-1 text-sm">{c.title}</p>}
      <p className="text-sm text-muted">{c.issuer}</p>
      {c.details && <p className="mt-1 whitespace-pre-line break-words text-sm">{c.details}</p>}
      {c.contact && <p className="mt-2 select-all break-words text-sm text-muted">Reach them: {c.contact}</p>}
      {c.number && <p className="mt-1 select-all text-sm text-muted">Number: {c.number}</p>}
      {c.expires_on && <p className={`mt-1 text-sm ${isExpired(c) ? "text-amber-300" : "text-muted"}`}>{isExpired(c) ? "Expired" : "Valid until"} {c.expires_on}</p>}
      {c.link.startsWith("https://") && (
        <a href={c.link} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 block break-all text-sm text-accent">{c.link}</a>
      )}
      {c.has_photo && (photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`data:image/jpeg;base64,${photo}`} alt={`Proof from ${c.name}`} className="mt-4 w-full rounded-xl" />
      ) : (
        <button type="button" disabled={busy} onClick={() => void run(async () => setPhoto((await getCertificatePhoto(c.coach_id)) ?? ""))} className={`${SECONDARY} mt-4 w-full`}>
          Show the photo
        </button>
      ))}
      {!approved && <p className="mt-4 text-xs text-muted">{{
        certificate: "Check that the name matches, and look the number up on the issuer's own website if you can.",
        athlete: "Check that the name matches, and look the result up on the event's or federation's own website.",
        self: "Talk to them first, then decide. Clients will see \"Approved by Meso & Diet\", not \"Certified\".",
      }[c.kind]}</p>}
      {refusing ? (
        <div className="mt-4 flex flex-col gap-3">
          <Field label="Why? The coach will see this.">
            <input maxLength={300} placeholder="The photo is too blurry to read." value={reason} onChange={(e) => setReason(e.target.value)} className={INPUT} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => void decide(false)} className={PRIMARY}>{approved ? "Remove approval" : "Send back"}</button>
            <button type="button" disabled={busy} onClick={() => setRefusing(false)} className={SECONDARY}>Cancel</button>
          </div>
        </div>
      ) : approved ? (
        <button type="button" onClick={() => setRefusing(true)} className="mt-3 cursor-pointer py-2 text-sm font-medium text-rose-300">Remove approval</button>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" disabled={busy || (c.has_photo && !photo)} onClick={() => void decide(true)} className={PRIMARY}>Approve</button>
          <button type="button" disabled={busy} onClick={() => setRefusing(true)} className={SECONDARY}>Not OK</button>
        </div>
      )}
      {status && !busy && <p role="alert" className="mt-3 text-sm text-rose-300">{status}</p>}
    </div>
  );
}
