import { addUp, buildMeals, resizeMeals, easyGrams, foodMacros, isEgg, type DietPlanSnapshot, type MacroTargets, type PlanFood, type PlanItem } from "@/lib/dietPlanEngine";
import { DEFAULT_DIET_PROFILE, computeBodyStats } from "@/lib/dietProfile";
import { isFastingDay } from "@/lib/ramadan";
import { getDietValue, type DietDay, type DietSnapshot, type ExtraFood, type Swap, type Swaps } from "@/lib/dietStore";

/** Swaps saved before people could pick any food were just one of these words. */
const OLD_SWAPS: Record<string, PlanFood> = {
  "chicken-breast": { name: "Chicken breast, raw (skinless)", grams: 100, per: [120, 23, 0, 2.6] },
  "rui-fish": { name: "Rui fish, raw", grams: 100, per: [112, 19, 0, 3.5] },
  "whole-egg": { name: "Whole egg, raw", grams: 100, per: [143, 12.6, 0.7, 9.5] },
  "white-rice": { name: "White rice (cooked)", grams: 100, per: [130, 2.7, 28, 0.3] },
  oats: { name: "Oats (dry)", grams: 100, per: [380, 13, 67, 7] },
  "brown-bread": { name: "Brown bread", grams: 100, per: [247, 9, 44, 3.2] },
};

/** The food to eat instead, or the planned one when the swap was made for something else. */
function applySwap(item: PlanItem, swap: Swap | string | undefined): PlanFood {
  if (!swap) return item;
  if (typeof swap === "string") {
    const food = OLD_SWAPS[swap];
    if (!food || food.name === item.name) return item;
    // The same protein or carbs as before, whichever the food is for.
    const by = food.per[1] * 4 > food.per[0] * 0.33 ? 1 : 2;
    return { ...food, grams: easyGrams((item.per[by] * item.grams) / food.per[by], food.name) };
  }
  if (swap.was !== item.name) return item;
  if (swap.wasGrams === item.grams) return swap;
  // The plan's portions changed since. A different portion no longer applies; a different food grows with the plan.
  if (swap.name === item.name) return item;
  return { ...swap, grams: easyGrams((swap.grams * item.grams) / swap.wasGrams, swap.name) };
}

export type DayItem = {
  id: string;
  /** What the plan says, before any swap. */
  planned: PlanItem;
  /** What to eat, or what was eaten once it's ticked. */
  label: string;
  food: PlanFood;
  macros: MacroTargets;
  eaten: boolean;
  swapped: boolean;
  /** The portion before it was changed to fit the rest of the day. */
  wasGrams?: number;
  /** Calories more or less than the planned food. */
  kcalChange: number;
};
export type DayView = {
  /** `plate` is what was eaten instead of the whole meal, which then has no items. */
  meals: { id: string; title: string; items: DayItem[]; plate?: ExtraFood[] }[];
  /** Ticked before the plan changed, so no longer part of it. */
  before: { id: string; food: ExtraFood }[];
  eaten: MacroTargets;
  /** Every meal of the day, eaten or not. Other food is not in it. */
  total: MacroTargets;
};

/** Small foods people count. */
const COUNTED = [
  { is: /^dates/i, grams: 8, one: "date", many: "dates" },
  { is: /^piyaju/i, grams: 25, one: "piyaju", many: "piyaju" },
];

const one = (n: number) => Math.round(n * 10) / 10;

/** "3 whole eggs (150g)" or "220g White rice (cooked)". */
export function foodLabel({ name, grams, amount }: { name: string; grams?: number; amount?: string }): string {
  if (amount) return `${name}, ${amount}`;
  if (grams === 0) return `No ${name}`;
  if (!grams) return name;
  const counted = COUNTED.find((c) => c.is.test(name));
  if (counted) {
    const n = Math.max(1, Math.round(grams / counted.grams));
    return `${n} ${n === 1 ? counted.one : counted.many} (${grams}g)`;
  }
  const eggs = Math.max(1, Math.round(grams / 50));
  if (isEgg(name)) return `${eggs} ${/^boiled/i.test(name) ? "boiled" : "whole"} ${eggs === 1 ? "egg" : "eggs"} (${grams}g)`;
  return `${grams}g ${name}`;
}

/** A food with its totals, the way eaten foods are saved. They stay the same when the plan changes later. */
export function asEaten(food: PlanFood): ExtraFood {
  const m = foodMacros(food);
  return { name: food.name, grams: food.grams, kcal: Math.round(m.kcal), p: one(m.p), c: one(m.c), f: one(m.f) };
}

/** One day of the plan: with swaps for the week and the day, what was eaten, and the totals. */
export function dayView(plan: DietPlanSnapshot, day: DietDay, weekSwaps: Swaps, locked = false): DayView {
  const ate = day.ate ?? {};
  const known = new Set<string>();
  const meals = plan.meals.map((meal) => ({
    id: meal.id,
    title: meal.title,
    plate: day.plates?.[meal.id],
    items: (day.plates?.[meal.id] ? [] : meal.items).map((planned): DayItem => {
      known.add(planned.id);
      const chosen = locked ? planned : applySwap(planned, day.swaps?.[planned.id] ?? weekSwaps[planned.id]);
      const own = day.fit?.[planned.id];
      // In a locked plan only the coach's own changes count.
      const fit = locked && !own?.coach ? undefined : own;
      // Only while it's still the same food and portion it was worked out for.
      const fits = fit?.name === chosen.name && fit.from === chosen.grams;
      const food = fits ? { ...chosen, grams: fit.to } : chosen;
      const eaten = Boolean(day.eaten?.[planned.id]);
      const saved = eaten ? ate[planned.id] : undefined;
      const macros = saved ? { kcal: saved.kcal, p: saved.p, c: saved.c, f: saved.f } : foodMacros(food);
      const swapped = saved ? saved.name !== planned.name : chosen !== planned;
      return {
        id: planned.id,
        planned,
        food,
        label: foodLabel(saved ?? food),
        macros,
        eaten,
        swapped,
        ...(fits && !eaten && fit.to !== fit.from && { wasGrams: fit.from }),
        kcalChange: swapped ? Math.round(macros.kcal) - Math.round(foodMacros(planned).kcal) : 0,
      };
    }),
  }));
  // Plates of a plan that has changed since still count as eaten.
  const lost = Object.entries(day.plates ?? {}).flatMap(([id, foods]) => (plan.meals.some((m) => m.id === id) ? [] : foods.map((food, i) => ({ id: `plate:${id}:${i}`, food }))));
  for (const m of plan.meals) if (day.plates?.[m.id]) m.items.forEach((it) => known.add(it.id));
  const before = Object.entries(ate).flatMap(([id, food]) => (known.has(id) || !day.eaten?.[id] ? [] : [{ id, food }])).concat(lost);
  const items = meals.flatMap((m) => m.items);
  const plates = meals.flatMap((m) => m.plate ?? []);
  return {
    meals,
    before,
    eaten: addUp([...items.filter((it) => it.eaten).map((it) => it.macros), ...plates, ...before.map((b) => b.food), ...(day.extra ?? [])]),
    total: addUp([...items.map((it) => it.macros), ...plates]),
  };
}

export const ACTIVE_WEEK_KEY = "mesotrack_diet_active_week_v1";

/** The diet week to show: the one picked last, or the newest. Browser only. */
export function activeDietWeek(data: DietSnapshot["data"], chosen?: number | null) {
  const weeks = getDietValue(data, "weeks") ?? [1];
  const wanted = chosen ?? Number(localStorage.getItem(ACTIVE_WEEK_KEY));
  return { weeks, week: weeks.includes(wanted) ? wanted : weeks[weeks.length - 1] };
}

/** Body stats and the meal plan, or null before the diet is set up. A coach's plan replaces the everyday one. */
export function dietPlan(data: DietSnapshot["data"], now = Date.now()) {
  const profile = getDietValue(data, "profile");
  if (!profile) return null;
  const stats = computeBodyStats({ ...DEFAULT_DIET_PROFILE, ...profile });
  const coach = getDietValue(data, "plan");
  const targets: MacroTargets = {
    kcal: Math.round(stats.calories),
    p: Math.round(stats.protein),
    c: Math.round(stats.carbs),
    f: Math.round(stats.fat),
  };
  const ramadan = !coach && isFastingDay(getDietValue(data, "ramadan"), now);
  const plan: DietPlanSnapshot = { targets, meals: coach ? resizeMeals(coach.meals, coach.targets, targets) : buildMeals(targets, ramadan) };
  return { stats, plan, coach, ramadan, locked: Boolean(coach?.locked) };
}

export function dayOf(data: DietSnapshot["data"], week: number, day: number): DietDay {
  return getDietValue(data, `day:${week}:${day}`) ?? {};
}

/** The day before this one, or null when there's none. Saturday comes from the week before. */
export function dayBefore(data: DietSnapshot["data"], weeks: number[], week: number, day: number): DietDay | null {
  if (day > 1) return dayOf(data, week, day - 1);
  const earlier = weeks.filter((w) => w < week);
  return earlier.length ? dayOf(data, Math.max(...earlier), 7) : null;
}

/** What's eaten and what the target is for today, the same numbers the Diet page opens with. */
export function dietToday(data: DietSnapshot["data"], now = new Date()) {
  const { week } = activeDietWeek(data);
  const diet = dietPlan(data, now.getTime());
  if (!diet) return null;
  const view = dayView(diet.plan, dayOf(data, week, now.getDay() + 1), getDietValue(data, `swaps:${week}`) ?? {}, diet.locked);
  return { eaten: view.eaten, goal: diet.plan.targets };
}
