import { check, getUserId } from "@/lib/coach";
import { dayView } from "@/lib/dietDay";
import type { DietPlanSnapshot } from "@/lib/dietPlanEngine";
import type { DietDay, ExtraFood } from "@/lib/dietStore";
import { createClient } from "@/lib/supabase/client";

/** The meal of a request for food that doesn't take the place of a planned one. */
export const EXTRA = "extra";

/** Food a client asks their coach about, or already ate, and what the coach said. */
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
  foods: ExtraFood[];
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
const dateHere = (now = new Date()) => clientNow({ utc_offset: -now.getTimezoneOffset() }, now.getTime()).date;

/** Newest first. Null while the database doesn't have requests yet. */
export async function listFoodRequests(linkId: string): Promise<FoodRequest[] | null> {
  const since = new Date(Date.now() - 8 * DAY_MS).toISOString();
  const result = await db().from("food_requests").select("*").eq("link_id", linkId).gte("created_at", since).order("created_at", { ascending: false });
  if (result.error?.code === "PGRST205") return null;
  return check<FoodRequest[]>(result);
}

/** What's still waiting for a coach's answer, for all clients. */
export async function listWaitingFood(linkIds: string[]): Promise<Pick<FoodRequest, "id" | "link_id" | "meal" | "meal_title" | "ate">[]> {
  if (!linkIds.length) return [];
  return check(await db().from("food_requests").select("id, link_id, meal, meal_title, ate").in("link_id", linkIds).eq("status", "waiting").order("created_at").limit(200));
}

/** Something to answer as a coach, or an answer to read as a client. */
export async function getFoodNews(): Promise<{ coach: boolean; client: boolean }> {
  const uid = await getUserId();
  if (!uid) return { coach: false, client: false };
  const [waiting, answers] = await Promise.all([
    db().from("food_requests").select("id").neq("client_id", uid).eq("status", "waiting").limit(1),
    db().from("food_requests").select("id").eq("client_id", uid).neq("status", "waiting").is("seen_at", null).limit(1),
  ]);
  return { coach: Boolean(waiting.data?.length), client: Boolean(answers.data?.length) };
}

/** Tells the other person's phone. Nothing is lost when it fails: they also see it in the app. */
const alertThem = (id: string) =>
  void fetch("/api/push/food", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => {});

export async function sendFoodRequest(r: {
  linkId: string; week: number; day: number; meal: string; title: string; foods: ExtraFood[]; photo: Blob | null; note: string; ate: boolean;
}) {
  let path: string | null = null;
  if (r.photo) {
    const uid = await getUserId();
    path = `${uid}/${r.linkId}/${crypto.randomUUID()}.jpg`;
    const { error } = await bucket().upload(path, r.photo, { contentType: "image/jpeg", cacheControl: "3600" });
    if (error) throw new Error("Your picture didn't upload. Check your connection and try again.");
  }
  try {
    const id = check<string>(await db().rpc("send_food_request", {
      p_link: r.linkId, p_date: dateHere(), p_offset: -new Date().getTimezoneOffset(), p_week: r.week, p_day: r.day,
      p_meal: r.meal, p_title: r.title, p_foods: r.foods, p_photo: path, p_note: r.note, p_ate: r.ate,
    }));
    alertThem(id);
  } catch (e) {
    if (path) await bucket().remove([path]).catch(() => {});
    throw e;
  }
}
export async function ateFoodRequest(id: string) {
  check(await db().rpc("ate_food_request", { p_id: id }));
  alertThem(id);
}
export async function cancelFoodRequest(r: FoodRequest) {
  check(await db().rpc("cancel_food_request", { p_id: r.id }));
  if (r.photo) await bucket().remove([r.photo]).catch(() => {});
}
export async function answerFoodRequest(r: FoodRequest, yes: boolean, foods: ExtraFood[], fit: FoodRequest["fit"], reply: string) {
  check(await db().rpc("answer_food_request", { p_id: r.id, p_yes: yes, p_foods: foods, p_fit: fit, p_reply: reply, p_ate: r.ate }));
  alertThem(r.id);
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

/** Puts eaten or allowed food in the day, in place of the planned meal's ticks. */
function putFood(plan: DietPlanSnapshot, day: DietDay, r: Pick<FoodRequest, "meal" | "foods">): DietDay {
  if (r.meal === EXTRA) return { ...day, extra: [...(day.extra ?? []), ...r.foods] };
  const eaten = { ...day.eaten };
  const ate = { ...day.ate };
  for (const { id } of plan.meals.find((m) => m.id === r.meal)?.items ?? []) {
    delete eaten[id];
    delete ate[id];
  }
  return { ...day, eaten, ate, plates: { ...day.plates, [r.meal]: [...(day.plates?.[r.meal] ?? []), ...r.foods] } };
}

const shortId = (id: string) => id.slice(0, 8);

/**
 * The day with one request worked in. Food counts once it's eaten or the coach said yes; the rest of the day
 * only changes with the coach's answer. Each step happens once, so it's safe to run again and again.
 */
export function withRequest(plan: DietPlanSnapshot, day: DietDay, r: FoodRequest): DietDay {
  const done = day.asked?.[shortId(r.id)];
  const asked = (step: 1 | 2) => ({ ...day.asked, [shortId(r.id)]: step });
  let next = day;
  if (!done && (r.ate || r.status === "yes")) next = { ...putFood(plan, next, r), asked: asked(1) };
  if (r.status === "yes" && done !== 2) next = { ...next, fit: { ...next.fit, ...r.fit }, asked: asked(2) };
  return next;
}

/** Takes the food of a request out again, and brings back the coach's first plan for the day. */
export function withoutRequest(day: DietDay, r: FoodRequest): DietDay {
  const same = (a: ExtraFood, b: ExtraFood) => a.name === b.name && a.kcal === b.kcal && a.amount === b.amount;
  const left = [...((r.meal === EXTRA ? day.extra : day.plates?.[r.meal]) ?? [])];
  for (const food of r.foods) {
    const at = left.findIndex((f) => same(f, food));
    if (at >= 0) left.splice(at, 1);
  }
  const plates = { ...day.plates };
  if (r.meal !== EXTRA) {
    if (left.length) plates[r.meal] = left;
    else delete plates[r.meal];
  }
  const fit = Object.fromEntries(Object.entries(day.fit ?? {}).filter(([id, f]) => r.fit[id]?.to !== f.to));
  return { ...day, ...(r.meal === EXTRA ? { extra: left } : { plates }), fit, asked: { ...day.asked, [shortId(r.id)]: 2 } };
}

/** Everything in the day, as planned and eaten, with the food outside the plan. */
export function wholeDay(view: ReturnType<typeof dayView>, extra: ExtraFood[] = []) {
  const all = [view.total, ...view.before.map((b) => b.food), ...extra];
  const sum = (key: "kcal" | "p" | "c" | "f") => all.reduce((n, m) => n + m[key], 0);
  return { kcal: sum("kcal"), p: sum("p"), c: sum("c"), f: sum("f") };
}
