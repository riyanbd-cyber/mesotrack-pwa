import { check, getUserId } from "@/lib/coach";
import { createClient } from "@/lib/supabase/client";

/** Free time each week. d: 0 is Sunday. from/to: minutes after midnight. */
export type FreeTime = { d: number; from: number; to: number };
export type CallSettings = { meet_link: string; minutes: number; per_month: number; timezone: string; hours: FreeTime[] };
export type Slot = { starts_at: string; ends_at: string; state: "free" | "mine" | "booked" | "busy" };
export type Call = {
  id: string;
  link_id: string;
  coach_id: string;
  client_id: string;
  starts_at: string;
  ends_at: string;
  topic: string;
  status: "booked" | "cancelled";
  cancelled_by: string | null;
  coach_seen_at: string | null;
  client_seen_at: string | null;
};

export const LENGTHS = [15, 20, 30, 45, 60];
const MINUTE = 60_000;

const db = () => createClient();
/** Calls have their own setup file. Until it has run there are none. */
const notSetUp = (error: { code?: string } | null) => error?.code === "PGRST205" || error?.code === "PGRST202";

/** Null when this coach hasn't set up calls, "off" until the setup file has run. */
export async function getCallSettings(coachId: string): Promise<CallSettings | null | "off"> {
  const result = await db().from("coach_call_settings").select("meet_link, minutes, per_month, timezone, hours").eq("coach_id", coachId).maybeSingle();
  return notSetUp(result.error) ? "off" : check<CallSettings | null>(result);
}
export async function saveCallSettings(s: CallSettings) {
  check(await db().rpc("save_call_settings", {
    p_meet: s.meet_link, p_minutes: s.minutes, p_per_month: s.per_month, p_timezone: s.timezone, p_hours: s.hours,
  }));
}
export async function getSlots(coachId: string): Promise<Slot[]> {
  return check<Slot[]>(await db().rpc("get_call_slots", { p_coach: coachId }));
}
/** Your calls that aren't over yet, as a coach or as a client, soonest first. */
export async function listCalls(): Promise<Call[]> {
  const result = await db().from("coach_calls").select("*").gt("ends_at", new Date().toISOString()).order("starts_at").limit(200);
  return notSetUp(result.error) ? [] : check<Call[]>(result);
}
export async function bookCall(linkId: string, startsAt: string, topic: string) {
  check(await db().rpc("book_call", { p_link: linkId, p_starts: startsAt, p_topic: topic }));
}
export async function cancelCall(id: string) {
  check(await db().rpc("cancel_call", { p_id: id }));
}
export async function setBusy(startsAt: string, busy: boolean) {
  check(await db().rpc("set_busy", { p_starts: startsAt, p_busy: busy }));
}
export async function seeCalls() {
  check(await db().rpc("see_calls"));
}

/** Booked or cancelled by the other person, and not looked at yet. */
export const isNews = (call: Call, uid: string) => !(call.coach_id === uid ? call.coach_seen_at : call.client_seen_at);

/** True when a call was booked or cancelled and you haven't looked yet. */
export async function hasCallNews(): Promise<boolean> {
  const uid = await getUserId();
  return uid ? (await listCalls()).some((c) => isNews(c, uid)) : false;
}

/** Turns what Google Meet gives you to copy into a plain link, or null if it isn't one. */
export function meetLink(text: string) {
  const match = text.match(/meet\.google\.com\/((?:lookup\/)?[a-z0-9_-]{3,60})/i);
  return match ? `https://meet.google.com/${match[1]}` : null;
}

/** People can join from 10 minutes before until the call is over. */
export const canJoin = (call: Call, now: number) => now >= Date.parse(call.starts_at) - 10 * MINUTE && now < Date.parse(call.ends_at);

export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
export function dayOf(iso: string, now: number) {
  const date = new Date(iso);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(date) - start(new Date(now))) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
}

export function googleCalendarLink(call: Call, title: string, meet: string) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const query = new URLSearchParams({
    action: "TEMPLATE", text: title, dates: `${stamp(call.starts_at)}/${stamp(call.ends_at)}`, details: `Join: ${meet}`, location: meet,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}
