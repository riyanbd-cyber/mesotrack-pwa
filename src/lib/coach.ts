import { createClient } from "@/lib/supabase/client";
import type { DietProfile } from "@/lib/dietProfile";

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
};
export type Payment = {
  id: string;
  link_id: string | null;
  client_name: string;
  amount: number;
  paid_on: string;
  note: string;
};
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
function check<T>({ data, error }: Result<T>): T {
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

export async function saveCoachPage(uid: string, page: Omit<CoachPage, "user_id" | "listed">, isNew: boolean) {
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

export async function getClientDiet(clientId: string): Promise<Record<string, unknown>> {
  const rows = check<{ key: string; value: unknown }[]>(
    await db().from("diet_data").select("key, value").eq("user_id", clientId)
  );
  return Object.fromEntries(rows.filter((r) => r.value != null).map((r) => [r.key, r.value]));
}

/** Changes only the goal and targets, on top of whatever the client saved last. */
export async function saveClientTargets(clientId: string, patch: Pick<DietProfile, "goal" | "targets">) {
  const latest = (await getClientDiet(clientId)).profile as DietProfile | undefined;
  if (!latest) throw new Error("This client hasn't set up their diet yet.");
  check(
    await db()
      .from("diet_data")
      .upsert(
        { user_id: clientId, key: "profile", value: { ...latest, ...patch }, updated_at: new Date().toISOString() },
        { onConflict: "user_id,key" }
      )
  );
}

export async function getSessions(clientId: string): Promise<Session[]> {
  const sessions = check<Omit<Session, "sets">[]>(
    await db()
      .from("workout_sessions")
      .select("id, schedule_day_id, created_at")
      .eq("user_id", clientId)
      .order("created_at", { ascending: false, nullsFirst: false })
      .limit(12)
  );
  if (!sessions.length) return [];
  const sets = check<LoggedSet[]>(
    await db().from("logged_sets").select("*").in("session_id", sessions.map((s) => s.id)).order("set_number")
  );
  return sessions.map((s) => ({ ...s, sets: sets.filter((x) => x.session_id === s.id) }));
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
