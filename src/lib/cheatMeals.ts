import { check, getUserId } from "@/lib/coach";
import { activeDietWeek } from "@/lib/dietDay";
import type { DietDay, DietSnapshot, ExtraFood } from "@/lib/dietStore";
import { EXTRA, clientNow, shortId, type FoodRequest } from "@/lib/foodRequests";
import { createClient } from "@/lib/supabase/client";

/** A meal outside the plan that the coach gave for one day. What the client sends for it is a FoodRequest. */
export type CheatMeal = {
  id: string;
  link_id: string;
  client_id: string;
  /** YYYY-MM-DD */
  on_date: string;
  meal: string;
  meal_title: string;
  note: string;
  fit: FoodRequest["fit"];
  created_at: string;
  sent_at: string | null;
  cancelled_at: string | null;
};

const DAY_MS = 86_400_000;
const db = () => createClient();
const offsetHere = () => -new Date().getTimezoneOffset();
/** YYYY-MM-DD on this person's own clock. */
export const todayHere = (now = new Date()) => clientNow({ utc_offset: -now.getTimezoneOffset() }, now.getTime()).date;
export const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * DAY_MS).toISOString().slice(0, 10);
/** 1 is Sunday, the way diet days are counted. */
const weekdayOf = (date: string) => new Date(date).getUTCDay() + 1;

/** "today", "tomorrow", "Friday" or "Fri 15 Jan". */
export function dayWords(date: string, today = todayHere()): string {
  const away = Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS);
  if (away === 0) return "today";
  if (away === 1) return "tomorrow";
  if (away === -1) return "yesterday";
  const far = Math.abs(away) > 6;
  return new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: far ? "short" : "long", ...(far && { day: "numeric", month: "short" }) });
}
/** "Dinner", or what an extra meal is called. */
export const cheatTitle = (m: Pick<CheatMeal, "meal" | "meal_title">) => (m.meal === EXTRA ? "Extra meal" : m.meal_title);

/** Newest day first, with the ones that were taken back. */
export async function listCheatMeals(linkId: string): Promise<CheatMeal[]> {
  return check(await db().from("cheat_meals").select("*").eq("link_id", linkId).gte("on_date", addDays(todayHere(), -8)).order("on_date", { ascending: false }));
}

/** Tells the client's phone. Nothing is lost when it fails: they also see it in the app. */
const alertThem = (body: { cheat: string } | { id: string }) =>
  void fetch("/api/push/food", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});

export async function planCheatMeal(m: Pick<CheatMeal, "link_id" | "on_date" | "meal" | "meal_title" | "note" | "fit">, old?: CheatMeal) {
  const id = check<string>(await db().rpc("plan_cheat_meal", { p_link: m.link_id, p_date: m.on_date, p_meal: m.meal, p_title: m.meal_title, p_note: m.note, p_fit: m.fit }));
  // The database replaces one on the same day by itself.
  if (old && old.on_date !== m.on_date) await cancelCheatMeal(old.id);
  alertThem({ cheat: id });
}
export async function cancelCheatMeal(id: string) {
  check(await db().rpc("cancel_cheat_meal", { p_id: id }));
}

/** Sends the picture, with the foods we could read in it. */
export async function sendCheatMeal(m: CheatMeal, week: number, foods: ExtraFood[], photo: Blob, note: string) {
  const bucket = db().storage.from("food-photos");
  const path = `${await getUserId()}/${m.link_id}/${crypto.randomUUID()}.jpg`;
  const { error } = await bucket.upload(path, photo, { contentType: "image/jpeg", cacheControl: "3600" });
  if (error) throw new Error("Your picture didn't upload. Check your connection and try again.");
  try {
    const id = check<string>(await db().rpc("send_cheat_meal", { p_cheat: m.id, p_offset: offsetHere(), p_week: week, p_foods: foods, p_photo: path, p_note: note }));
    alertThem({ id });
  } catch (e) {
    await bucket.remove([path]).catch(() => {});
    throw e;
  }
}
/** The coach's numbers, and the rest of that day. */
export async function checkCheatMeal(r: FoodRequest, foods: ExtraFood[], fit: FoodRequest["fit"], reply: string) {
  check(await db().rpc("check_cheat_meal", { p_id: r.id, p_foods: foods, p_fit: fit, p_reply: reply }));
  alertThem({ id: r.id });
}

/** Where a date of the last or the coming days is in someone's diet. */
export function dietDayOf(data: DietSnapshot["data"], date: string, today = todayHere()): { week: number; day: number } {
  const { weeks, week } = activeDietWeek(data);
  const day = weekdayOf(date);
  // Yesterday was in the week before when today is Sunday.
  const earlier = date < today && day > weekdayOf(today) ? weeks.filter((w) => w < week) : [];
  return { week: earlier.length ? Math.max(...earlier) : week, day };
}

/**
 * The day with the coach's portions for a cheat meal, or without them when it was taken back.
 * Each step happens once, so it's safe to run again and again.
 */
export function withCheatMeal(day: DietDay, m: CheatMeal): DietDay {
  const key = shortId(m.id);
  const done = day.asked?.[key];
  if (!m.cancelled_at) return done ? day : { ...day, fit: { ...day.fit, ...m.fit }, asked: { ...day.asked, [key]: 1 } };
  if (done !== 1) return day;
  const fit = Object.fromEntries(Object.entries(day.fit ?? {}).filter(([id, f]) => m.fit[id]?.to !== f.to));
  return { ...day, fit, asked: { ...day.asked, [key]: 2 } };
}

const one = (n: number) => Math.round(n * 10) / 10;
/** The same food with other macros. Calories follow from them: 4 a gram for protein and carbs, 9 for fat. */
export function withMacros(food: ExtraFood, change: Partial<Pick<ExtraFood, "p" | "c" | "f">>): ExtraFood {
  const next = { ...food, ...change };
  // How much of the fat is cooking oil isn't known any more.
  delete next.oil;
  return { ...next, kcal: Math.round(next.p * 4 + next.c * 4 + next.f * 9) };
}
/** How many pieces or grams of a food there are, when that's known. */
export function amountOf(food: ExtraFood): { count: number; unit: string; step: number } | null {
  const [, count, unit] = food.amount?.match(/^([\d.]+) (?:× )?(.+)$/) ?? [];
  if (Number(count) > 0) return { count: Number(count), unit, step: unit === "ml" ? 50 : /cup|bowl|plate|serving|glass|mug/i.test(unit) ? 0.5 : 1 };
  return food.grams ? { count: food.grams, unit: "g", step: 10 } : null;
}
/** More or less of a food, with everything in it. */
export function withAmount(food: ExtraFood, count: number): ExtraFood {
  const now = amountOf(food);
  if (!now || !(count > 0)) return food;
  const by = count / now.count;
  return {
    ...food,
    ...(food.amount && { amount: food.amount.replace(/^[\d.]+/, String(count)) }),
    ...(food.grams && { grams: Math.round(food.grams * by) }),
    ...(food.oil !== undefined && { oil: Math.round(food.oil * by) }),
    kcal: Math.round(food.kcal * by), p: one(food.p * by), c: one(food.c * by), f: one(food.f * by),
  };
}
