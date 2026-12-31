import { check } from "@/lib/coach";
import { createClient } from "@/lib/supabase/client";

/** What a client tells their coach at the start. */
export type ClientAnswers = {
  injuries: string;
  health: string;
  avoid_foods: string;
  experience: "new" | "some" | "experienced";
  days: number;
  place: "gym" | "home" | "both";
};

export const EXPERIENCE: Record<ClientAnswers["experience"], string> = {
  new: "New to training",
  some: "Some experience",
  experienced: "Experienced",
};
export const PLACE: Record<ClientAnswers["place"], string> = { gym: "Gym", home: "Home", both: "Gym and home" };

export async function getAnswers(linkId: string): Promise<ClientAnswers | null> {
  return check(
    await createClient().from("client_answers").select("injuries, health, avoid_foods, experience, days, place").eq("link_id", linkId).maybeSingle()
  );
}
export async function saveAnswers(linkId: string, answers: ClientAnswers) {
  check(await createClient().from("client_answers").upsert({ link_id: linkId, ...answers, updated_at: new Date().toISOString() }));
}

const NOT_FOODS = new Set(["and", "any", "all", "not", "the", "eat", "food", "foods", "allergic", "allergy", "don't", "dont", "like", "love", "hate", "none", "nothing", "with", "too", "much", "raw", "cooked", "dry"]);
const words = (text: string) =>
  (text.toLowerCase().match(/[a-z']{3,}/g) ?? []).filter((w) => !NOT_FOODS.has(w)).map((w) => w.replace(/(?<=..)s$/, ""));

/** What people write for a whole group of foods, and the foods in it. */
const FAMILIES: [RegExp, string[]][] = [
  [/^nut$/, ["almond", "cashew", "pistachio", "walnut", "badam", "peanut"]],
  [/^(dairy|lactose|milk)$/, ["milk", "curd", "doi", "yogurt", "cheese", "paneer", "chhana", "butter", "ghee", "whey", "lassi", "borhani"]],
  [/^(seafood|fish)$/, ["fish", "ilish", "hilsa", "tuna", "salmon", "mackerel", "sardine", "pangas", "tilapia", "rui", "katla", "koi", "prawn", "shrimp", "chingri"]],
  [/^(shellfish|prawn|shrimp|chingri)$/, ["prawn", "shrimp", "chingri", "crab"]],
  [/^(gluten|wheat)$/, ["wheat", "bread", "roti", "ruti", "paratha", "pasta", "noodle", "semai", "suji", "naan", "luchi", "biscuit"]],
  [/^(meat|vegetarian|vegan)$/, ["chicken", "beef", "mutton", "lamb", "duck", "liver", "fish", "prawn", "shrimp"]],
];

/** Tells whether a food is one the client avoids. It looks at names only, so the coach still reads what was written. */
export function avoids(text: string) {
  const list = words(text).flatMap((w) => [w, ...FAMILIES.flatMap(([group, foods]) => (group.test(w) ? foods : []))]);
  return (food: string) => list.length > 0 && words(food).some((w) => list.some((a) => w.endsWith(a)));
}
