import type { Badge } from "@/lib/certificates";

/** Says how a coach was approved. Only a real certificate is called "certified". */
export default function CertifiedBadge({ badge, short = false }: { badge: Badge; short?: boolean }) {
  const label = { certificate: "Certified", athlete: "International athlete", self: "Approved by Meso & Diet" }[badge.kind];
  return (
    <span className="mt-1 flex items-start gap-1.5 text-xs text-accent">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9.5" />
        <path d="M8 12.5l2.7 2.7L16 9.8" />
      </svg>
      <span>{short || badge.kind === "self" ? label : `${label}: ${badge.title}, ${badge.issuer}`}</span>
    </span>
  );
}
