import { check } from "@/lib/coach";
import { createClient } from "@/lib/supabase/client";

/** certificate: a coaching certificate. athlete: international achievements. self: self-taught, approved after a talk. */
export type Kind = "certificate" | "athlete" | "self";
export type Certificate = {
  kind: Kind;
  details: string;
  contact: string;
  title: string;
  issuer: string;
  number: string;
  link: string;
  expires_on: string | null;
  status: "pending" | "approved" | "rejected";
  reason: string;
};
export type SentCertificate = Certificate & {
  coach_id: string;
  name: string;
  email: string;
  sent_at: string;
  has_photo: boolean;
};
/** What clients see of an approved coach. */
export type Badge = { coach_id: string; kind: Kind; title: string; issuer: string };

const db = () => createClient();
/** This part has its own setup file. Until that has run, nobody needs approval. */
const notSetUp = (error: { code?: string } | null) => error?.code === "PGRST205" || error?.code === "PGRST202";

/** The approved ones among these coaches. "off" until the setup file has run. */
export async function getBadges(coachIds: string[]): Promise<Badge[] | "off"> {
  if (!coachIds.length) return [];
  const result = await db().rpc("get_certificates", { p_coaches: coachIds });
  return notSetUp(result.error) ? "off" : check<Badge[]>(result);
}

/** Your own application, or null when you haven't sent one. */
export async function getMyCertificate(uid: string): Promise<Certificate | null | "off"> {
  const result = await db().from("coach_certificates")
    .select("kind, details, contact, title, issuer, number, link, expires_on, status, reason").eq("coach_id", uid).maybeSingle();
  return notSetUp(result.error) ? "off" : check<Certificate | null>(result);
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
export const isExpired = (c: Pick<Certificate, "expires_on">) => Boolean(c.expires_on && c.expires_on < today());
/** True when this coach may take clients. */
export const mayCoach = (c: Certificate | null | "off") => c === "off" || (c?.status === "approved" && !isExpired(c));

export async function submitCertificate(c: Pick<Certificate, "kind" | "details" | "contact" | "title" | "issuer" | "number" | "link" | "expires_on">, photo: string) {
  check(await db().rpc("submit_certificate", {
    p_kind: c.kind, p_details: c.details, p_contact: c.contact, p_title: c.title, p_issuer: c.issuer, p_number: c.number, p_link: c.link, p_expires: c.expires_on, p_photo: photo,
  }));
}

export async function listCertificates(): Promise<SentCertificate[]> {
  const result = await db().rpc("admin_list_certificates");
  return notSetUp(result.error) ? [] : check<SentCertificate[]>(result);
}
export async function getCertificatePhoto(coachId: string): Promise<string | null> {
  return check<string | null>(await db().rpc("admin_certificate_photo", { p_coach: coachId }));
}
export async function reviewCertificate(c: SentCertificate, approve: boolean, reason = "") {
  check(await db().rpc("admin_review_certificate", { p_coach: c.coach_id, p_sent: c.sent_at, p_approve: approve, p_reason: reason }));
}
