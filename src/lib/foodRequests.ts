import { check, getUserId } from "@/lib/coach";
import { dayView } from "@/lib/dietDay";
import type { DietPlanSnapshot } from "@/lib/dietPlanEngine";
import type { DietDay, ExtraFood } from "@/lib/dietStore";
import { createClient } from "@/lib/supabase/client";

/** The meal of a request for food that doesn't take the place of a planned one. */
export const EXTRA = "extra";

/** A cheat meal the client sent, and what the coach said. */
export type FoodRequest = {
  id: string;
  link_id: string;
  client_id: string;
  on_date: string;
  /** The client's clock, in minutes ahead of UTC. */
  utc_offset: number;
  week: number;
  day: number;
  meal: string;
  meal_title: string;
  /** Empty when the picture couldn't be read and the coach hasn't filled it in yet. */
  foods: ExtraFood[];
  /** What was counted before the coach checked it. */
  first_foods: ExtraFood[] | null;
  photo: string | null;
  note: string;
  ate: boolean;
  created_at: string;
  status: "waiting" | "yes" | "no";
  fit: NonNullable<DietDay["fit"]>;
  reply: string;
  answered_at: string | null;
  seen_at: string | null;
};

/** "for lunch", "in the afternoon". */
export function mealWords(r: Pick<FoodRequest, "meal_title">): string {
  const meal = r.meal_title.toLowerCase();
  return meal === "afternoon" ? "in the afternoon" : `for ${meal}`;
}

const HOUR = 3600;
const DAY_MS = 86_400_000;
const PHOTO_DAYS = 30;
const db = () => createClient();
const bucket = () => db().storage.from("food-photos");

/** The day a client is on, by their own clock. */
export function clientNow(r: Pick<FoodRequest, "utc_offset">, now = Date.now()) {
  const local = new Date(now + r.utc_offset * 60_000);
  return { date: local.toISOString().slice(0, 10), hour: local.getUTCHours() + local.getUTCMinutes() / 60 };
}

/** Newest first. Null while the database doesn't have requests yet. */
export async function listFoodRequests(linkId: string): Promise<FoodRequest[] | null> {
  const since = new Date(Date.now() - 8 * DAY_MS).toISOString();
  const result = await db().from("food_requests").select("*").eq("link_id", linkId).gte("created_at", since).order("created_at", { ascending: false });
  if (result.error?.code === "PGRST205") return null;
  return check<FoodRequest[]>(result);
}

/** What's still waiting for a coach's answer, for all clients. */
export async function listWaitingFood(linkIds: string[]): Promise<Pick<FoodRequest, "id" | "link_id" | "meal" | "meal_title">[]> {
  if (!linkIds.length) return [];
  return check(await db().from("food_requests").select("id, link_id, meal, meal_title").in("link_id", linkIds).eq("status", "waiting").order("created_at").limit(200));
}

/** Something to check as a coach. As a client, a cheat meal to send today or an answer to read. */
export async function getFoodNews(): Promise<{ coach: boolean; client: boolean }> {
  const uid = await getUserId();
  if (!uid) return { coach: false, client: false };
  const today = clientNow({ utc_offset: -new Date().getTimezoneOffset() }).date;
  const [waiting, answers, cheat] = await Promise.all([
    db().from("food_requests").select("id").neq("client_id", uid).eq("status", "waiting").limit(1),
    db().from("food_requests").select("id").eq("client_id", uid).neq("status", "waiting").is("seen_at", null).limit(1),
    db().from("cheat_meals").select("id").eq("client_id", uid).eq("on_date", today).is("sent_at", null).is("cancelled_at", null).limit(1),
  ]);
  return { coach: Boolean(waiting.data?.length), client: Boolean(answers.data?.length || cheat.data?.length) };
}

export async function cancelFoodRequest(r: FoodRequest) {
  check(await db().rpc("cancel_food_request", { p_id: r.id }));
  if (r.photo) await bucket().remove([r.photo]).catch(() => {});
}
export async function seeFoodAnswers() {
  check(await db().rpc("see_food_answers"));
}

/** A private address for the picture that stops working after an hour. */
export async function foodPhotoLink(path: string): Promise<string | null> {
  const { data } = await bucket().createSignedUrl(path, HOUR);
  return data?.signedUrl ?? null;
}

async function listPhotos(uid: string) {
  const { data: folders, error } = await bucket().list(uid, { limit: 1000 });
  // The bucket doesn't exist yet: there's nothing in it.
  if (error) return /not found/i.test(error.message) ? [] : null;
  const files = await Promise.all(folders.map((f) => bucket().list(`${uid}/${f.name}`, { limit: 1000 })));
  if (files.some((f) => f.error)) return null;
  return files.flatMap((f, i) => (f.data ?? []).map((file) => ({ path: `${uid}/${folders[i].name}/${file.name}`, at: Date.parse(file.created_at ?? "") })));
}
/** Coaches can't open pictures older than 30 days. This also deletes the files. */
export async function deleteOldFoodPhotos() {
  const uid = await getUserId();
  const old = ((uid && (await listPhotos(uid))) || []).filter((f) => f.at < Date.now() - PHOTO_DAYS * DAY_MS);
  if (old.length) await bucket().remove(old.map((f) => f.path));
}
/** Before an account goes. */
export async function deleteAllFoodPhotos(uid: string) {
  const all = await listPhotos(uid);
  if (!all || (all.length && (await bucket().remove(all.map((f) => f.path))).error)) {
    throw new Error("Couldn't delete your food pictures. Check your connection and try again.");
  }
}

/** Puts food in the day, in place of the planned meal and its ticks. */
function putFood(plan: DietPlanSnapshot, day: DietDay, meal: string, foods: ExtraFood[]): DietDay {
  if (meal === EXTRA) return { ...day, extra: [...(day.extra ?? []), ...foods] };
  const eaten = { ...day.eaten };
  const ate = { ...day.ate };
  for (const { id } of plan.meals.find((m) => m.id === meal)?.items ?? []) {
    delete eaten[id];
    delete ate[id];
  }
  return { ...day, eaten, ate, plates: { ...day.plates, [meal]: [...(day.plates?.[meal] ?? []), ...foods] } };
}
function takeOut(day: DietDay, meal: string, foods: ExtraFood[]): DietDay {
  const left = [...((meal === EXTRA ? day.extra : day.plates?.[meal]) ?? [])];
  for (const food of foods) {
    const at = left.findIndex((f) => f.name === food.name && f.kcal === food.kcal && f.amount === food.amount);
    if (at >= 0) left.splice(at, 1);
  }
  if (meal === EXTRA) return { ...day, extra: left };
  const plates = { ...day.plates };
  if (left.length) plates[meal] = left;
  else delete plates[meal];
  return { ...day, plates };
}

/** Enough to tell them apart within a day. */
export const shortId = (id: string) => id.slice(0, 8);

/**
 * The day with a cheat meal worked in. It counts from the moment it's sent, and the coach's numbers and portions
 * take over once they come. Each step happens once, so it's safe to run again and again.
 */
export function withRequest(plan: DietPlanSnapshot, day: DietDay, r: FoodRequest): DietDay {
  const done = day.asked?.[shortId(r.id)];
  const asked = (step: 1 | 2) => ({ ...day.asked, [shortId(r.id)]: step });
  if (r.status !== "yes") return done || !r.ate || r.status === "no" ? day : { ...putFood(plan, day, r.meal, r.foods), asked: asked(1) };
  if (done === 2) return day;
  const before = done ? takeOut(day, r.meal, r.first_foods ?? r.foods) : day;
  return { ...putFood(plan, before, r.meal, r.foods), fit: { ...day.fit, ...r.fit }, asked: asked(2) };
}
/** Takes a cheat meal out again that the coach hasn't checked yet. */
export const withoutRequest = (day: DietDay, r: FoodRequest): DietDay => ({ ...takeOut(day, r.meal, r.foods), asked: { ...day.asked, [shortId(r.id)]: 2 } });

/** Everything in the day, as planned and eaten, with the food outside the plan. */
export function wholeDay(view: ReturnType<typeof dayView>, extra: ExtraFood[] = []) {
  const all = [view.total, ...view.before.map((b) => b.food), ...extra];
  const sum = (key: "kcal" | "p" | "c" | "f") => all.reduce((n, m) => n + m[key], 0);
  return { kcal: sum("kcal"), p: sum("p"), c: sum("c"), f: sum("f") };
}
