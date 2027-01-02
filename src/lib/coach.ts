import { createClient } from "@/lib/supabase/client";
import type { DietProfile } from "@/lib/dietProfile";
import type { CoachPlan } from "@/lib/dietStore";
import { oneRepMax } from "@/lib/stats";
import type { Exercise } from "@/lib/workoutLog";

export type CoachPage = {
  user_id: string;
  name: string;
  headline: string;
  bio: string;
  monthly_fee: number;
  currency: string;
  accepting: boolean;
  listed?: boolean;
};
export type CoachLink = {
  id: string;
  coach_id: string;
  client_id: string;
  client_name: string;
  contact: string;
  goal: string;
  status: "requested" | "active" | "declined" | "ended";
  monthly_fee: number;
  message: string;
  created_at: string;
  started_at: string | null;
  /** The weekday for check-ins, 0 for Sunday. Empty means any day. */
  checkin_day?: number | null;
};
export type Payment = {
  id: string;
  link_id: string | null;
  client_name: string;
  amount: number;
  paid_on: string;
  note: string;
};
/** A bKash transaction ID a client sent, for the coach to check. */
export type Claim = {
  id: string;
  link_id: string;
  amount: number;
  trx_id: string;
  status: "pending" | "confirmed" | "rejected";
  created_at: string;
};
export type Message = { id: string; sender_id: string; body: string; created_at: string };
export type ManagedCoach = CoachPage & { email: string; listed: boolean; clients: number };
export type CoachPageValues = Omit<CoachPage, "user_id" | "listed">;
export type LoggedSet = {
  session_id: string;
  exercise_id: string;
  set_number: number;
  set_type: string;
  reps: number;
  load: number;
  rir: number | null;
  sub_sets?: { load: number; reps: number }[] | null;
};
export type Session = { id: string; schedule_day_id: string; created_at: string | null; sets: LoggedSet[] };

export const CURRENCIES = ["BDT", "USD", "EUR", "GBP", "INR", "AUD", "CAD"];

type Result<T> = { data: T | null; error: { code?: string; message: string } | null };

/** Turns database errors into something a person can act on. */
export function check<T>({ data, error }: Result<T>): T {
  if (!error) return data as T;
  if (error.code === "PGRST205" || error.code === "PGRST202") {
    throw new Error("Coaching isn't switched on yet. The site owner needs to run the setup file in Supabase.");
  }
  if (error.code === "23505") throw new Error("You already have a coach, or a request waiting.");
  // P0001: a message written in our own database functions.
  if (error.code === "P0001") throw new Error(error.message);
  throw new Error("That didn't work. Check your connection and try again.");
}

const db = () => createClient();

export async function getUserId(): Promise<string | null> {
  const { data } = await db().auth.getSession();
  return data.session?.user.id ?? null;
}

export async function getMyCoachPage(uid: string): Promise<CoachPage | null> {
  return check(await db().from("coach_profiles").select("*").eq("user_id", uid).maybeSingle());
}

export async function saveCoachPage(uid: string, page: CoachPageValues, isNew: boolean) {
  const { currency, ...rest } = page;
  const table = db().from("coach_profiles");
  // The currency is fixed once chosen, so totals never mix two currencies.
  check(isNew ? await table.insert({ ...rest, currency }) : await table.update(rest).eq("user_id", uid));
}

export async function listCoaches(): Promise<CoachPage[]> {
  return check(await db().from("coach_profiles").select("*").eq("listed", true).order("created_at"));
}

export async function getCoach(id: string): Promise<CoachPage | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = check<CoachPage[]>(await db().rpc("get_coach", { p_coach: id }));
  return rows[0] ?? null;
}

export async function getMyCoachLink(uid: string): Promise<CoachLink | null> {
  return check(
    await db().from("coach_clients").select("*").eq("client_id", uid).in("status", ["requested", "active"]).maybeSingle()
  );
}

export async function listClients(uid: string): Promise<CoachLink[]> {
  return check(await db().from("coach_clients").select("*").eq("coach_id", uid).order("created_at", { ascending: false }));
}

export async function requestCoach(coach: string, name: string, contact: string, goal: string) {
  check(await db().rpc("request_coach", { p_coach: coach, p_name: name, p_contact: contact, p_goal: goal }));
}
export async function answerRequest(id: string, accept: boolean) {
  check(await db().rpc("answer_request", { p_id: id, p_accept: accept }));
}
export async function endCoaching(id: string) {
  check(await db().rpc("end_coaching", { p_id: id }));
}
export async function updateClient(id: string, fee: number, message: string) {
  check(await db().rpc("update_client", { p_id: id, p_fee: fee, p_message: message }));
}

export async function getNote(linkId: string): Promise<string> {
  const row = check<{ body: string } | null>(
    await db().from("coach_notes").select("body").eq("link_id", linkId).maybeSingle()
  );
  return row?.body ?? "";
}
export async function saveNote(linkId: string, body: string) {
  check(await db().from("coach_notes").upsert({ link_id: linkId, body }));
}

export async function listPayments(uid: string): Promise<Payment[]> {
  return check(await db().from("coach_payments").select("*").eq("coach_id", uid).order("paid_on", { ascending: false }));
}
export async function addPayment(link: CoachLink, amount: number, paidOn: string, note: string) {
  check(
    await db()
      .from("coach_payments")
      .insert({ link_id: link.id, client_name: link.client_name, amount, paid_on: paidOn, note })
  );
}
export async function deletePayment(id: string) {
  check(await db().from("coach_payments").delete().eq("id", id));
}

/** The bKash part has its own setup file. Until that has run there is simply no number and nothing to check. */
const notSetUp = (error: { code?: string } | null) => error?.code === "PGRST205" || error?.code === "PGRST202";

export async function getBkash(coachId: string): Promise<string | null> {
  const result = await db().rpc("get_bkash", { p_coach: coachId });
  return notSetUp(result.error) ? null : check<string | null>(result);
}
export async function getMyBkash(uid: string): Promise<string> {
  const result = await db().from("coach_bkash").select("number").eq("coach_id", uid).maybeSingle();
  return notSetUp(result.error) ? "" : check<{ number: string } | null>(result)?.number ?? "";
}
/** An empty number takes it off the page. */
export async function saveBkash(uid: string, number: string) {
  const table = db().from("coach_bkash");
  const result = number ? await table.upsert({ coach_id: uid, number }) : await table.delete().eq("coach_id", uid);
  if (notSetUp(result.error)) throw new Error("bKash isn't switched on yet. The site owner needs to run its setup file in Supabase.");
  check(result);
}
/** Turns "+880 1712-345678" into "01712345678". Null when it isn't a Bangladeshi mobile number. */
export function bkashNumber(text: string) {
  const digits = text.replace(/\D/g, "").replace(/^(00)?880?(?=1)/, "0");
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}

export async function requestCoachPaid(coach: string, name: string, contact: string, goal: string, trx: string) {
  check(await db().rpc("request_coach_paid", { p_coach: coach, p_name: name, p_contact: contact, p_goal: goal, p_trx: trx }));
}
export async function sendPayment(linkId: string, trx: string) {
  check(await db().rpc("send_payment", { p_link: linkId, p_trx: trx }));
}
export async function answerPayment(id: string, received: boolean) {
  check(await db().rpc("answer_payment", { p_id: id, p_received: received }));
}
/** The latest payment a client sent. */
export async function getLastClaim(linkId: string): Promise<Claim | null> {
  const result = await db().from("payment_claims").select("*").eq("link_id", linkId)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  return notSetUp(result.error) ? null : check<Claim | null>(result);
}
/** Payments waiting for this coach to check, oldest first. */
export async function listWaitingClaims(uid: string): Promise<Claim[]> {
  const result = await db().from("payment_claims").select("*").eq("coach_id", uid).eq("status", "pending").order("created_at");
  return notSetUp(result.error) ? [] : check<Claim[]>(result);
}

export async function getClientDiet(clientId: string): Promise<Record<string, unknown>> {
  const rows = check<{ key: string; value: unknown }[]>(
    await db().from("diet_data").select("key, value").eq("user_id", clientId)
  );
  return Object.fromEntries(rows.filter((r) => r.value != null).map((r) => [r.key, r.value]));
}

/** Sends a diet plan with its goal and targets. Weight and measurements stay as the client saved them last. */
export async function sendDietPlan(clientId: string, draft: DietProfile, plan: CoachPlan) {
  const latest = (await getClientDiet(clientId)).profile as DietProfile | undefined;
  const { kcal: calories, p: protein, c: carbs, f: fat } = plan.targets;
  const profile: DietProfile = { ...(latest ?? draft), goal: draft.goal, targets: { calories, protein, carbs, fat } };
  const updated_at = new Date().toISOString();
  check(
    await db().from("diet_data").upsert(
      [
        { user_id: clientId, key: "profile", value: profile, updated_at },
        { user_id: clientId, key: "plan", value: plan, updated_at },
      ],
      { onConflict: "user_id,key" }
    )
  );
}

/** The last 150 finished workouts, newest first. */
async function getSessions(userId: string): Promise<Session[]> {
  type Row = Omit<Session, "sets"> & { logged_sets: LoggedSet[] | null };
  const rows = check<Row[]>(
    await db()
      .from("workout_sessions")
      .select("id, schedule_day_id, created_at, logged_sets(*)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false, nullsFirst: false })
      .limit(150)
  );
  return rows
    .filter((row) => row.logged_sets?.length)
    .map(({ logged_sets, ...row }) => ({ ...row, sets: logged_sets!.sort((a, b) => a.set_number - b.set_number) }));
}

/** When you finished your workouts, newest first. */
export async function getWorkoutDates(userId: string): Promise<string[]> {
  const rows = check<{ created_at: string }[]>(
    await db().from("workout_sessions").select("created_at").eq("user_id", userId)
      .not("created_at", "is", null).order("created_at", { ascending: false }).limit(1000)
  );
  return rows.map((r) => r.created_at);
}

/** The best estimated one-rep max so far for each of these exercises. */
export async function getBests(userId: string, exerciseIds: string[]): Promise<Record<string, number>> {
  const rows = check<Pick<LoggedSet, "exercise_id" | "load" | "reps">[]>(
    await db().from("logged_sets").select("exercise_id, load, reps, workout_sessions!inner(user_id)")
      .eq("workout_sessions.user_id", userId).in("exercise_id", [...new Set(exerciseIds)]).neq("set_type", "W")
      .gt("load", 0).order("load", { ascending: false }).limit(1000)
  );
  const bests: Record<string, number> = {};
  for (const r of rows) bests[r.exercise_id] = Math.max(bests[r.exercise_id] ?? 0, oneRepMax(Number(r.load), r.reps));
  return bests;
}

export type ProgressData = {
  sessions: Session[];
  diet: Record<string, unknown>;
  exercises: Pick<Exercise, "id" | "name">[];
  days: { id: string; title: string }[];
};

/** Everything the progress page shows, for yourself or for one of your clients. */
export async function getProgress(userId: string): Promise<ProgressData> {
  const [sessions, diet, exercises, days] = await Promise.all([
    getSessions(userId),
    getClientDiet(userId),
    db().from("exercises").select("id, name"),
    db().from("schedule_days").select("id, title"),
  ]);
  return { sessions, diet, exercises: check(exercises), days: check(days) };
}

export async function listMessages(linkId: string): Promise<Message[]> {
  const rows = check<Message[]>(
    await db().from("coach_messages").select("id, sender_id, body, created_at").eq("link_id", linkId)
      .order("created_at", { ascending: false }).limit(200)
  );
  return rows.reverse();
}
export async function sendMessage(linkId: string, body: string) {
  check(await db().from("coach_messages").insert({ link_id: linkId, body }));
}
export async function readMessages(linkId: string) {
  check(await db().rpc("read_messages", { p_link: linkId }));
}
/** How many unread messages wait in each conversation. */
export async function getUnread(uid: string): Promise<Record<string, number>> {
  // Only current coaching: once it ends, the chat is closed and can't be marked read.
  const active = check<{ id: string }[]>(await db().from("coach_clients").select("id").eq("status", "active"));
  if (!active.length) return {};
  const rows = check<{ link_id: string }[]>(
    await db().from("coach_messages").select("link_id").in("link_id", active.map((c) => c.id)).neq("sender_id", uid).is("read_at", null).limit(500)
  );
  const counts: Record<string, number> = {};
  for (const { link_id } of rows) counts[link_id] = (counts[link_id] ?? 0) + 1;
  return counts;
}
/** True when a message, a request to join or a payment is waiting. */
export async function hasCoachNews(): Promise<boolean> {
  const uid = await getUserId();
  if (!uid) return false;
  const [unread, requests, claims] = await Promise.all([
    getUnread(uid),
    db().from("coach_clients").select("id").eq("coach_id", uid).eq("status", "requested").limit(1),
    listWaitingClaims(uid),
  ]);
  return Object.keys(unread).length > 0 || Boolean(requests.data?.length) || claims.length > 0;
}

export async function isSiteAdmin(): Promise<boolean> {
  return check(await db().rpc("is_site_admin"));
}
export async function listManagedCoaches(): Promise<ManagedCoach[]> {
  return check(await db().rpc("admin_list_coaches"));
}
export async function saveManagedCoach(email: string, page: CoachPageValues, listed: boolean) {
  check(
    await db().rpc("admin_save_coach", {
      p_email: email, p_name: page.name, p_headline: page.headline, p_bio: page.bio, p_fee: page.monthly_fee,
      p_currency: page.currency, p_accepting: page.accepting, p_listed: listed,
    })
  );
}

export async function deleteMyAccount() {
  check(await db().rpc("delete_my_account"));
}

/** When each client last finished a workout. */
export async function getLastWorkouts(clientIds: string[]): Promise<Record<string, string>> {
  if (!clientIds.length) return {};
  const rows = check<{ user_id: string; created_at: string }[]>(
    await db()
      .from("workout_sessions")
      .select("user_id, created_at")
      .in("user_id", clientIds)
      .not("created_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(1000)
  );
  const last: Record<string, string> = {};
  for (const row of rows) last[row.user_id] ??= row.created_at;
  return last;
}

export function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2,
  }).format(amount);
}

/** Local date as YYYY-MM-DD, the same shape the database uses. */
export function isoDate(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const sum = (payments: Payment[]) => payments.reduce((total, p) => total + Number(p.amount), 0);

/** What an active client still owes for the current month. */
export function owedThisMonth(link: CoachLink, payments: Payment[]) {
  if (link.status !== "active") return 0;
  const month = isoDate().slice(0, 7);
  const paid = sum(payments.filter((p) => p.link_id === link.id && p.paid_on.startsWith(month)));
  return Math.max(0, Number(link.monthly_fee) - paid);
}

export function daysAgo(iso: string | null | undefined) {
  if (!iso) return "No workouts yet";
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(new Date()) - start(new Date(iso))) / 86_400_000);
  return days <= 0 ? "Trained today" : days === 1 ? "Trained yesterday" : `Trained ${days} days ago`;
}

export type Feedback = { id: string; email: string; body: string; created_at: string; seen_at: string | null };
export async function sendFeedback(body: string) {
  const res = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }) });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "That didn't send.");
}
/** For the site owner: the latest messages. They count as read from now on. */
export async function listFeedback(): Promise<Feedback[]> {
  const messages = check<Feedback[]>(
    await db().from("feedback").select("id, email, body, created_at, seen_at").order("created_at", { ascending: false }).limit(200)
  );
  if (messages.some((m) => !m.seen_at)) await db().rpc("see_feedback");
  return messages;
}
/** How many messages the site owner hasn't read. Zero for everyone else. */
export async function countNewFeedback(): Promise<number> {
  if (!(await getUserId())) return 0;
  return (await db().rpc("new_feedback")).data ?? 0;
}
