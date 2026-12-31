import { check, getUserId } from "@/lib/coach";
import { createClient } from "@/lib/supabase/client";

export type CheckIn = {
  id: string;
  link_id: string;
  weight_kg: number | null;
  plan: number;
  energy: number;
  sleep: number;
  hunger: number;
  pain: string;
  note: string;
  created_at: string;
  reply: string | null;
  replied_at: string | null;
  reply_seen_at: string | null;
};
export type CheckInAnswers = Pick<CheckIn, "weight_kg" | "plan" | "energy" | "sleep" | "hunger" | "pain" | "note">;

/** Each question is answered from 1 to 5. */
export const SCALES = [
  { key: "plan", label: "Followed the plan", short: "On plan", low: "Not at all", high: "Fully" },
  { key: "energy", label: "Energy", short: "Energy", low: "Very low", high: "Great" },
  { key: "sleep", label: "Sleep", short: "Sleep", low: "Bad", high: "Great" },
  { key: "hunger", label: "Hunger", short: "Hunger", low: "Not hungry", high: "Very hungry" },
] as const;

const db = () => createClient();
const DAY_MS = 86_400_000;
/** The same wait as send_checkin in the database. */
const WAIT_DAYS = 6;

/** When the next check-in opens, or null if it's open now. */
export function nextCheckIn(last: Pick<CheckIn, "created_at"> | undefined, now = Date.now()): Date | null {
  if (!last) return null;
  const opens = Date.parse(last.created_at) + WAIT_DAYS * DAY_MS;
  return opens > now ? new Date(opens) : null;
}

/** Newest first. */
export async function listCheckIns(linkId: string): Promise<CheckIn[]> {
  return check(
    await db().from("coach_checkins").select("*").eq("link_id", linkId).order("created_at", { ascending: false }).limit(60)
  );
}
export async function sendCheckIn(linkId: string, a: CheckInAnswers) {
  check(
    await db().rpc("send_checkin", {
      p_link: linkId, p_weight: a.weight_kg, p_plan: a.plan, p_energy: a.energy, p_sleep: a.sleep,
      p_hunger: a.hunger, p_pain: a.pain, p_note: a.note,
    })
  );
}
export async function replyToCheckIn(id: string, reply: string) {
  check(await db().rpc("reply_checkin", { p_id: id, p_reply: reply }));
}
export async function seeCheckInReplies(linkId: string) {
  check(await db().rpc("see_checkin_replies", { p_link: linkId }));
}

/** Pain written in a client's latest check-in, while it has no reply. "No" and the like don't count. */
export async function getUnansweredPain(linkIds: string[]): Promise<Pick<CheckIn, "id" | "link_id" | "pain">[]> {
  const rows = check<Pick<CheckIn, "id" | "link_id" | "pain" | "replied_at">[]>(
    await db().from("coach_checkins").select("id, link_id, pain, replied_at").in("link_id", linkIds)
      .order("created_at", { ascending: false }).limit(1000)
  );
  const seen = new Set<string>();
  return rows.filter((r) => {
    if (seen.has(r.link_id)) return false;
    seen.add(r.link_id);
    return !r.replied_at && r.pain.trim() !== "" && !/^(no|none|nope|nothing|nil|na|n\/a|not? pain|not really|all good|-+|0)\W*$/i.test(r.pain.trim());
  });
}

/** For a coach: which clients' latest check-in has no reply. For a client: whether a reply is waiting. */
export async function getCheckInNews(uid: string): Promise<{ toAnswer: string[]; reply: boolean }> {
  type Row = Pick<CheckIn, "link_id" | "replied_at" | "reply_seen_at"> & { client_id: string };
  const rows = check<Row[]>(
    await db().from("coach_checkins").select("link_id, client_id, replied_at, reply_seen_at, coach_clients!inner(status)")
      .eq("coach_clients.status", "active").order("created_at", { ascending: false }).limit(1000)
  );
  const latest = new Map<string, Row>();
  for (const row of rows) if (row.client_id !== uid && !latest.has(row.link_id)) latest.set(row.link_id, row);
  return {
    toAnswer: [...latest.values()].filter((r) => !r.replied_at).map((r) => r.link_id),
    reply: rows.some((r) => r.client_id === uid && r.replied_at && !r.reply_seen_at),
  };
}
/** True when a check-in needs an answer, or an answer hasn't been read. */
export async function hasCheckInNews(): Promise<boolean> {
  const uid = await getUserId();
  if (!uid) return false;
  const { toAnswer, reply } = await getCheckInNews(uid);
  return reply || toAnswer.length > 0;
}
