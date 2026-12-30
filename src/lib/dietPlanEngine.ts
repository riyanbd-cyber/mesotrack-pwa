export type WeightBasis = "raw" | "cooked";

export interface MacroTargets {
  kcal: number;
  p: number;
  c: number;
  f: number;
}

export interface PlanMealItem {
  id: string;
  label: string;
  grams: number;
  unitLabel: string;
  p: number;
  c: number;
  f: number;
  kcal: number;
  tag: string;
  swapHint?: string;
}

export interface PlanMeal {
  id: string;
  title: string;
  subtitle: string;
  items: PlanMealItem[];
}

export interface DietPlanSnapshot {
  week: number;
  basis: WeightBasis;
  targets: MacroTargets;
  meals: PlanMeal[];
  signature: string;
}

const BASE_TARGETS: MacroTargets = { kcal: 2057, p: 132, c: 246, f: 60 };

const BASE_MEALS: PlanMeal[] = [
  {
    id: "meal-1",
    title: "Meal 1 — Breakfast",
    subtitle: "Everyday Bangladesh morning base with eggs, oats, banana & almonds",
    items: [
      { id: "m1-eggs", label: "Whole eggs", grams: 150, unitLabel: "150g Whole eggs", p: 19, c: 1, f: 14, kcal: 215, tag: "Protein", swapHint: "3 whole eggs + 2 egg whites" },
      { id: "m1-oats", label: "Oats (dry)", grams: 60, unitLabel: "60g Oats (dry)", p: 8, c: 40, f: 4, kcal: 230, tag: "Carb", swapHint: "or 2 slices brown bread" },
      { id: "m1-banana", label: "Banana (kola)", grams: 115, unitLabel: "115g Banana (kola)", p: 1, c: 26, f: 0, kcal: 105, tag: "Fruit" },
      { id: "m1-almonds", label: "Almonds (unsalted, raw)", grams: 15, unitLabel: "15g Almonds (unsalted, not roasted)", p: 3, c: 3, f: 8, kcal: 95, tag: "Fat" },
    ],
  },
  {
    id: "meal-2",
    title: "Meal 2 — Lunch",
    subtitle: "Core midday plate — chicken breast, rice, bottle gourd & cooking oil",
    items: [
      { id: "m2-chicken", label: "Chicken breast (boneless, skinless)", grams: 180, unitLabel: "180g Chicken breast (boneless, skinless)", p: 41, c: 0, f: 5, kcal: 220, tag: "Protein" },
      { id: "m2-rice", label: "White rice", grams: 220, unitLabel: "220g White rice", p: 6, c: 62, f: 1, kcal: 285, tag: "Carb" },
      { id: "m2-lau", label: "Bottle gourd (lau)", grams: 150, unitLabel: "150g Bottle gourd (lau)", p: 1, c: 5, f: 0, kcal: 25, tag: "Vegetable", swapHint: "150g thick/watery dal + salad" },
      { id: "m2-oil", label: "Cooking oil", grams: 5, unitLabel: "5g Cooking oil", p: 0, c: 0, f: 5, kcal: 45, tag: "Fat" },
    ],
  },
  {
    id: "meal-3",
    title: "Meal 3 — Afternoon / Pre-Workout",
    subtitle: "Light carb, fruit & nut top-up",
    items: [
      { id: "m3-bread", label: "Brown bread", grams: 60, unitLabel: "60g Brown bread", p: 6, c: 26, f: 2, kcal: 150, tag: "Carb", swapHint: "or 150g boiled potato" },
      { id: "m3-guava", label: "Guava (peyara)", grams: 150, unitLabel: "150g Guava (peyara)", p: 4, c: 21, f: 2, kcal: 110, tag: "Fruit" },
      { id: "m3-peanuts", label: "Peanuts / china badam", grams: 15, unitLabel: "15g Peanuts / china badam (unsalted, not roasted)", p: 4, c: 2, f: 7, kcal: 85, tag: "Fat" },
    ],
  },
  {
    id: "meal-4",
    title: "Meal 4 — Dinner",
    subtitle: "Evening recovery — rui fish, rice, cucumber & mustard oil",
    items: [
      { id: "m4-rui", label: "Rui fish", grams: 180, unitLabel: "180g Rui fish", p: 34, c: 0, f: 6, kcal: 195, tag: "Protein", swapHint: "or chicken breast / lean fish" },
      { id: "m4-rice", label: "White rice", grams: 200, unitLabel: "200g White rice", p: 5, c: 56, f: 1, kcal: 255, tag: "Carb" },
      { id: "m4-cucumber", label: "Cucumber (shosha)", grams: 100, unitLabel: "100g Cucumber (shosha)", p: 1, c: 4, f: 0, kcal: 17, tag: "Vegetable" },
      { id: "m4-oil", label: "Mustard oil (shorisher tel)", grams: 5, unitLabel: "5g Mustard oil (shorisher tel)", p: 0, c: 0, f: 5, kcal: 45, tag: "Fat" },
    ],
  },
];

const EGG_GRAMS = 50;

/** Amounts people can weigh easily: whole eggs, tens of grams, or fives for oil and nuts. */
export function easyGrams(grams: number, food: string): number {
  const step = /\beggs?\b/i.test(food) ? EGG_GRAMS : grams < 20 ? 5 : 10;
  return Math.max(step, Math.round(grams / step) * step);
}

export function sumMeals(meals: PlanMeal[]): MacroTargets {
  let kcal = 0, p = 0, c = 0, f = 0;
  for (const meal of meals) {
    for (const item of meal.items) {
      kcal += item.kcal;
      p += item.p;
      c += item.c;
      f += item.f;
    }
  }
  return { kcal: Math.round(kcal), p: Math.round(p), c: Math.round(c), f: Math.round(f) };
}

export function buildScaledStarterMeals(targets: MacroTargets, basis: WeightBasis = "raw"): PlanMeal[] {
  const pScale = targets.p > 0 ? targets.p / BASE_TARGETS.p : 1;
  const cScale = targets.c > 0 ? targets.c / BASE_TARGETS.c : 1;
  const fScale = targets.f > 0 ? targets.f / BASE_TARGETS.f : 1;
  const basisNote = basis === "cooked" ? "cooked" : "raw";

  const scaled = BASE_MEALS.map((meal) => ({
    ...meal,
    items: meal.items.map((item) => {
      const dominant =
        item.tag === "Protein" ? pScale :
        item.tag === "Carb" || item.tag === "Fruit" ? cScale :
        item.tag === "Fat" ? fScale : 1;
      const grams = easyGrams(item.grams * dominant, item.label);
      const p = Math.round(item.p * pScale);
      const c = Math.round(item.c * cScale);
      const f = Math.round(item.f * fScale);
      const kcal = Math.round(p * 4 + c * 4 + f * 9);
      const suffix = item.label.toLowerCase().includes("rice") ? ` (${basisNote})` : "";
      return {
        ...item,
        grams,
        p,
        c,
        f,
        kcal,
        unitLabel: `${grams}g ${item.label}${suffix}`,
      };
    }),
  }));

  // Lock total macros to targets so 100% ticked = 0g gap and exact kcal parity
  const current = sumMeals(scaled);
  const dp = targets.p - current.p;
  const dc = targets.c - current.c;
  const df = targets.f - current.f;

  const pItem = scaled[1]?.items[0];
  const cItem = scaled[1]?.items[1];
  const fItem = scaled[1]?.items[3];
  if (pItem) pItem.p = Math.max(0, pItem.p + dp);
  if (cItem) cItem.c = Math.max(0, cItem.c + dc);
  if (fItem) fItem.f = Math.max(0, fItem.f + df);
  for (const it of [pItem, cItem, fItem]) {
    if (it) it.kcal = Math.max(0, Math.round(it.p * 4 + it.c * 4 + it.f * 9));
  }

  return scaled;
}

export function buildDietPlanSnapshot(
  week: number,
  basis: WeightBasis,
  targets: MacroTargets
): DietPlanSnapshot {
  const cleanTargets: MacroTargets = {
    kcal: Math.round(targets.kcal),
    p: Math.round(targets.p),
    c: Math.round(targets.c),
    f: Math.round(targets.f),
  };
  const meals = buildScaledStarterMeals(cleanTargets, basis);
  const signature = `w${week}_${basis}_${cleanTargets.kcal}-${cleanTargets.p}-${cleanTargets.c}-${cleanTargets.f}`;
  return { week, basis, targets: cleanTargets, meals, signature };
}
