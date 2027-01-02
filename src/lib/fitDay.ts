import { dayView } from "@/lib/dietDay";
import { addUp, fitToTarget, foodKind, foodMacros, type DietPlanSnapshot, type PlanItem } from "@/lib/dietPlanEngine";
import type { DietDay, Swaps } from "@/lib/dietStore";

/** Calories this close to the target need no change. */
const CLOSE = 100;
/** The meals left never lose, or gain, more than a third of their calories. */
const MOST = 1 / 3;

const ENDS: [RegExp, number][] = [[/sehri|suhoor/i, 6], [/breakfast/i, 11], [/lunch/i, 16], [/afternoon|snack|workout/i, 18.5], [/iftar/i, 20]];

/** Which meal it's about time for. */
export function mealNow(meals: { title: string }[], hour: number): number {
  const at = meals.findIndex((m) => hour < (ENDS.find(([is]) => is.test(m.title))?.[1] ?? 24));
  return at < 0 ? meals.length - 1 : at;
}

/**
 * The first meal that can still change: not eaten yet, and not before the last one eaten.
 * `ahead` are meals with food that says nothing about the ones before it, like a cheat meal for dinner sent at noon.
 */
export function restStarts(plan: DietPlanSnapshot, day: DietDay, weekSwaps: Swaps, hour: number, locked = false, ahead: string[] = []): number {
  const now = dayView(plan, day, weekSwaps, locked);
  return Math.max(mealNow(plan.meals, hour), now.meals.reduce((last, m, i) => ((m.plate && !ahead.includes(m.id)) || m.items.some((it) => it.eaten) ? i + 1 : last), 0));
}

/**
 * New portions for the meals still to come, after someone ate something that wasn't in the plan.
 * Protein is never cut, nothing goes below half, and small differences are left alone.
 * Meals before the last one eaten count as planned: people often forget to tick them.
 */
export function fitRest(plan: DietPlanSnapshot, day: DietDay, weekSwaps: Swaps, hour: number, locked = false, ahead: string[] = []): NonNullable<DietDay["fit"]> {
  if (!Object.keys(day.plates ?? {}).length && !day.extra?.length) return {};
  const now = dayView(plan, day, weekSwaps, locked);
  const plain = dayView(plan, { ...day, fit: undefined }, weekSwaps, locked);
  const from = restStarts(plan, day, weekSwaps, hour, locked, ahead);

  const later = plain.meals.slice(from).flatMap((m) => m.items.map((it): PlanItem => ({ ...it.food, id: it.id })));
  const ids = new Set(later.map((it) => it.id));
  const fit = Object.fromEntries(Object.entries(day.fit ?? {}).filter(([id]) => !ids.has(id)));
  if (!later.length) return fit;

  const left = addUp(later.map(foodMacros));
  const fixed = addUp([...now.meals.slice(0, from).flatMap((m) => [...m.items.map((it) => it.macros), ...(m.plate ?? [])]), ...now.meals.slice(from).flatMap((m) => m.plate ?? []), ...now.before.map((b) => b.food), ...(day.extra ?? [])]);
  const over = fixed.kcal + left.kcal - plan.targets.kcal;
  if (Math.abs(over) <= CLOSE) return fit;

  const change = Math.max(-left.kcal * MOST, Math.min(left.kcal * MOST, -over));
  const eaten: PlanItem = { id: "eaten", name: "Eaten", grams: 100, per: [fixed.kcal, fixed.p, fixed.c, fixed.f] };
  const keep = ["eaten", ...(over > 0 ? later.filter((it) => foodKind(it.per) === "protein").map((it) => it.id) : [])];
  const sized = fitToTarget([eaten, ...later], { ...plan.targets, kcal: fixed.kcal + left.kcal + change }, keep, over > 0 ? [0.5, 1] : [1, 1.5]);
  for (const it of sized) {
    const was = later.find((l) => l.id === it.id);
    if (was && was.grams !== it.grams) fit[it.id] = { name: it.name, from: was.grams, to: it.grams };
  }
  return fit;
}
