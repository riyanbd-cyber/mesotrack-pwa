import { getUnansweredPain } from "@/lib/checkins";
import { check, type CoachLink } from "@/lib/coach";
import { dayOf, dayView, dietPlan } from "@/lib/dietDay";
import { EXTRA, listWaitingFood, mealWords } from "@/lib/foodRequests";
import { getDietValue } from "@/lib/dietStore";
import { createClient } from "@/lib/supabase/client";

export type NeedKind = "food" | "pain" | "note" | "workout" | "protein";
/** One client who needs their coach, and why. */
export type Need = { id: string; linkId: string; name: string; kind: NeedKind; text: string; href: string };

const DAY_MS = 86_400_000;
const NO_WORKOUT_DAYS = 5;
const HIDE_DAYS = 3;
const DONE_KEY = "mesotrack_needs_done_v1";

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysSince = (iso: string, now: Date) => Math.round((startOfDay(now) - startOfDay(new Date(iso))) / DAY_MS);
const shorten = (text: string) => (text.length > 80 ? `${text.slice(0, 77).trimEnd()}...` : text);

/** Average protein over the last week, when it's well under the target. Needs three logged days to say anything. */
export function lowProtein(rows: { key: string; value: unknown; updated_at: string }[], now: Date): { eaten: number; goal: number } | null {
  const data = Object.fromEntries(rows.filter((r) => r.value != null).map((r) => [r.key, r.value]));
  const diet = dietPlan(data);
  if (!diet) return null;
  const since = now.getTime() - 7 * DAY_MS;
  // Today isn't over yet, so it would always look low.
  const today = startOfDay(now);
  const logged = rows.flatMap(({ key, updated_at }) => {
    const match = key.match(/^day:(\d+):([1-7])$/);
    const at = Date.parse(updated_at);
    if (!match || at < since || at >= today) return [];
    const [week, day] = [Number(match[1]), Number(match[2])];
    const { eaten } = dayView(diet.plan, dayOf(data, week, day), getDietValue(data, `swaps:${week}`) ?? {}, diet.locked);
    return eaten.kcal > 0 ? [eaten.p] : [];
  });
  if (logged.length < 3) return null;
  const eaten = Math.round(logged.reduce((sum, p) => sum + p, 0) / logged.length);
  const goal = diet.plan.targets.p;
  return eaten < goal * 0.75 ? { eaten, goal } : null;
}

type DietRow = { user_id: string; key: string; value: unknown; updated_at: string };
type NoteRow = {
  id: string;
  client_note: string;
  exercises: { name: string } | null;
  schedule_days: { day_index: number; workout_schedules: { user_id: string } };
};

export async function getNeeds(clients: CoachLink[], lastWorkouts: Record<string, string>, now = new Date()): Promise<Need[]> {
  if (!clients.length) return [];
  const db = createClient();
  const ids = clients.map((c) => c.client_id);
  const weekAgo = new Date(now.getTime() - 8 * DAY_MS).toISOString();
  const none = () => [];
  // One part failing shouldn't hide the others.
  const [pain, notes, food, dietRows] = await Promise.all([
    getUnansweredPain(clients.map((c) => c.id)).catch(none),
    db.from("routine_slots")
      .select("id, client_note, exercises(name), schedule_days!inner(day_index, workout_schedules!inner(user_id))")
      .eq("client_note_new", true).limit(200)
      .then((r) => check(r) as unknown as NoteRow[]).then((r) => r, none),
    listWaitingFood(clients.map((c) => c.id)).catch(none),
    Promise.all([
      db.from("diet_data").select("user_id, key, value, updated_at").in("user_id", ids).in("key", ["profile", "plan"]).limit(1000),
      db.from("diet_data").select("user_id, key, value, updated_at").in("user_id", ids).like("key", "day:%").gte("updated_at", weekAgo).limit(1000),
      db.from("diet_data").select("user_id, key, value, updated_at").in("user_id", ids).like("key", "swaps:%").limit(1000),
    ]).then((all) => all.flatMap((r) => check<DietRow[]>(r))).then((r) => r, none),
  ]) as [{ link_id: string; id: string; pain: string }[], NoteRow[], Awaited<ReturnType<typeof listWaitingFood>>, DietRow[]];

  const all = clients.flatMap((c): Need[] => {
    const page = `/coach/clients/${c.id}`;
    const about = (kind: NeedKind, key: string, text: string, query: string): Need => ({ id: `${c.id}:${kind}:${key}`, linkId: c.id, name: c.client_name, kind, text, href: `${page}?${query}` });
    const needs: Need[] = food.filter((f) => f.link_id === c.id).map((f) => {
      const meal = f.meal === EXTRA ? "" : ` ${mealWords(f)}`;
      return about("food", f.id, f.ate ? `Ate something else${meal}. Adjust the rest of the day` : `Asks to eat something else${meal}`, "tab=diet");
    });
    needs.push(...pain.filter((p) => p.link_id === c.id).map((p) => about("pain", p.id, `Pain: ${shorten(p.pain)}`, "tab=progress")));
    for (const n of notes) {
      const day = n.schedule_days;
      if (day.workout_schedules.user_id !== c.client_id) continue;
      needs.push(about("note", `${n.id}:${n.client_note.length}`, `${n.exercises?.name ?? "Exercise"}: ${shorten(n.client_note)}`, `tab=workout&day=${day.day_index}`));
    }
    const last = lastWorkouts[c.client_id];
    const from = last ?? c.started_at;
    if (from && daysSince(from, now) >= NO_WORKOUT_DAYS) {
      needs.push(about("workout", "", last ? `No workout for ${daysSince(last, now)} days` : `No workout since starting ${daysSince(from, now)} days ago`, "tab=chat&about=workout"));
    }
    const low = lowProtein(dietRows.filter((r) => r.user_id === c.client_id), now);
    if (low) needs.push(about("protein", "", `Eating ${low.eaten}g of ${low.goal}g protein a day`, "tab=chat&about=protein"));
    return needs;
  });
  // Someone may be waiting with the food in front of them.
  const hungry = new Set(all.filter((n) => n.kind === "food").map((n) => n.linkId));
  return [...all.filter((n) => hungry.has(n.linkId)), ...all.filter((n) => !hungry.has(n.linkId))];
}

/** A message to start from. The coach can change it before sending. */
export function readyMessage(about: string | null, name: string): string {
  const first = name.trim().split(/\s+/)[0];
  if (about === "workout") return `Hi ${first}, I haven't seen a workout from you in a few days. Is everything okay? If the plan is hard to fit in, tell me and I'll change it.`;
  if (about === "protein") return `Hi ${first}, your protein has been a bit low this week. Try adding eggs, fish, chicken or dal to one meal a day. Want me to change the plan to make it easier?`;
  return "";
}

/** Hidden for a few days on this device, after a message or by hand. */
function readDone(): Record<string, number> {
  try {
    return (JSON.parse(localStorage.getItem(DONE_KEY) ?? "null") as Record<string, number>) ?? {};
  } catch {
    return {};
  }
}
export function hideNeed(id: string, now = Date.now()) {
  const kept = Object.entries(readDone()).filter(([, until]) => until > now);
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify({ ...Object.fromEntries(kept), [id]: now + HIDE_DAYS * DAY_MS }));
  } catch {}
}
export function openNeeds(needs: Need[], now = Date.now()) {
  const done = readDone();
  return needs.filter((n) => !(done[n.id] > now));
}
