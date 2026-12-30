import { buildDietPlanSnapshot, easyGrams, type DietPlanSnapshot, type MacroTargets } from "@/lib/dietPlanEngine";
import { DEFAULT_DIET_PROFILE, computeBodyStats } from "@/lib/dietProfile";
import { getDietValue, type DietDay, type DietSnapshot } from "@/lib/dietStore";

type LocalFoodItem = {
  id: string;
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
};

const BD_FOOD_DB: LocalFoodItem[] = [
  { id: "chicken-breast", name: "Chicken breast (boneless, skinless)", kcal: 120, p: 23, c: 0, f: 2.6 },
  { id: "rui-fish", name: "Rui fish (lean fillet)", kcal: 112, p: 19, c: 0, f: 3.2 },
  { id: "whole-egg", name: "Whole eggs", kcal: 143, p: 12.6, c: 0.7, f: 9.5 },
  { id: "white-rice", name: "Cooked white rice", kcal: 130, p: 2.7, c: 28, f: 0.3 },
  { id: "oats", name: "Rolled oats", kcal: 389, p: 16.9, c: 66.3, f: 6.9 },
  { id: "brown-bread", name: "Brown bread", kcal: 250, p: 9, c: 47, f: 3.2 },
  { id: "banana", name: "Banana", kcal: 89, p: 1.1, c: 22.8, f: 0.3 },
  { id: "almonds", name: "Almonds", kcal: 579, p: 21.2, c: 21.6, f: 49.9 },
  { id: "peanut-butter", name: "Peanut butter", kcal: 588, p: 25, c: 20, f: 50 },
  { id: "cucumber", name: "Cucumber & salad greens", kcal: 16, p: 0.7, c: 3.6, f: 0.1 },
  { id: "mustard-oil", name: "Mustard / cooking oil", kcal: 884, p: 0, c: 0, f: 100 },
];

const FOOD_MAP = new Map<string, LocalFoodItem>(BD_FOOD_DB.map((f) => [f.id, f]));

const ALIASES: Record<string, string> = {
  egg: "whole-egg",
  eggs: "whole-egg",
  "whole-eggs": "whole-egg",
  "egg-whites": "egg-white",
  rice: "white-rice",
  "cooked-white-rice": "white-rice",
  fish: "rui-fish",
  lentils: "dal",
  oil: "mustard-oil",
  bread: "brown-bread",
};

function resolveFood(rawId: string | undefined, rawLabel: string | undefined) {
  const normId = (rawId ?? "").toLowerCase().trim().replaceAll("_", "-");
  if (FOOD_MAP.has(normId)) return FOOD_MAP.get(normId) ?? null;
  if (ALIASES[normId] && FOOD_MAP.has(ALIASES[normId])) {
    return FOOD_MAP.get(ALIASES[normId]) ?? null;
  }
  const text = (rawLabel ?? "").toLowerCase();
  if (text.includes("chicken")) return FOOD_MAP.get("chicken-breast") ?? null;
  if (text.includes("fish") || text.includes("rui")) return FOOD_MAP.get("rui-fish") ?? null;
  if (text.includes("egg white")) return FOOD_MAP.get("egg-white") ?? null;
  if (text.includes("egg")) return FOOD_MAP.get("whole-egg") ?? null;
  if (text.includes("rice")) return FOOD_MAP.get("white-rice") ?? null;
  if (text.includes("oat")) return FOOD_MAP.get("oats") ?? null;
  if (text.includes("bread")) return FOOD_MAP.get("brown-bread") ?? null;
  if (text.includes("banana") || text.includes("kola")) return FOOD_MAP.get("banana") ?? null;
  if (text.includes("almond")) return FOOD_MAP.get("almonds") ?? null;
  if (text.includes("peanut")) return FOOD_MAP.get("peanut-butter") ?? null;
  if (text.includes("dal") || text.includes("lentil")) return FOOD_MAP.get("dal") ?? null;
  if (text.includes("cucumber") || text.includes("salad") || text.includes("gourd")) {
    return FOOD_MAP.get("cucumber") ?? null;
  }
  if (text.includes("oil")) return FOOD_MAP.get("mustard-oil") ?? null;
  return null;
}

export const SWAP_GROUPS: Record<string, string[]> = {
  "chicken-breast": ["chicken-breast", "rui-fish", "whole-egg"],
  "rui-fish": ["rui-fish", "chicken-breast", "whole-egg"],
  "whole-egg": ["whole-egg", "chicken-breast", "rui-fish"],
  "white-rice": ["white-rice", "brown-bread", "oats"],
  "brown-bread": ["brown-bread", "white-rice", "oats"],
  oats: ["oats", "brown-bread", "white-rice"],
};

const CARB_SWAP_IDS = new Set(["white-rice", "oats", "brown-bread"]);
const PROTEIN_SWAP_IDS = new Set(["chicken-breast", "rui-fish", "whole-egg", "egg-white"]);

function computeSwappedGrams(
  baseFoodId: string,
  targetFoodId: string,
  baseGrams: number,
  baseMacros: { p: number; c: number; f: number }
): number {
  const targetFood = FOOD_MAP.get(targetFoodId);
  if (!targetFood) return baseGrams;

  if (CARB_SWAP_IDS.has(baseFoodId) && CARB_SWAP_IDS.has(targetFoodId) && targetFood.c > 0) {
    const raw = (baseMacros.c / targetFood.c) * 100;
    return easyGrams(raw, targetFood.name);
  }

  if (PROTEIN_SWAP_IDS.has(baseFoodId) && PROTEIN_SWAP_IDS.has(targetFoodId) && targetFood.p > 0) {
    const raw = (baseMacros.p / targetFood.p) * 100;
    return easyGrams(raw, targetFood.name);
  }

  return baseGrams;
}

export const NO_SWAPS: Record<string, string> = {};

export function sumMacros(items: { macros: MacroTargets }[]): MacroTargets {
  return items.reduce(
    (acc, { macros }) => ({
      kcal: acc.kcal + macros.kcal,
      p: acc.p + macros.p,
      c: acc.c + macros.c,
      f: acc.f + macros.f,
    }),
    { kcal: 0, p: 0, c: 0, f: 0 }
  );
}

/** The planned meals with the person's swaps applied. */
export function plannedMeals(plan: DietPlanSnapshot, swaps: Record<string, string>) {
  return plan.meals.map((meal) => ({
    id: meal.id,
    title: meal.title.replace(/^Meal \d+ — /, ""),
    items: meal.items.map((item) => {
      const baseFoodId = resolveFood(undefined, item.label)?.id ?? "";
      const base: MacroTargets = { kcal: item.kcal, p: item.p, c: item.c, f: item.f };
      const swappedFood = FOOD_MAP.get(swaps[item.id] ?? "");
      const canSwap = Boolean(SWAP_GROUPS[baseFoodId]);
      if (!swappedFood || swappedFood.id === baseFoodId) {
        return { id: item.id, baseFoodId, foodId: baseFoodId, canSwap, name: item.label, grams: item.grams, macros: base, kcalChange: 0 };
      }
      const grams = computeSwappedGrams(baseFoodId, swappedFood.id, item.grams, base);
      const kcal = swappedFood.kcal * (grams / 100);
      return {
        id: item.id,
        baseFoodId,
        foodId: swappedFood.id,
        canSwap,
        name: swappedFood.name,
        grams,
        macros: {
          kcal,
          p: swappedFood.p * (grams / 100),
          c: swappedFood.c * (grams / 100),
          f: swappedFood.f * (grams / 100),
        },
        /** Calories more or less than the food it replaced. */
        kcalChange: Math.round(kcal) - Math.round(base.kcal),
      };
    }),
  }));
}

/** Ticked meals plus foods added by hand. */
export function eatenMacros(meals: ReturnType<typeof plannedMeals>, day: DietDay): MacroTargets {
  const ticked = meals.flatMap((m) => m.items).filter((it) => day.eaten?.[it.id]);
  return sumMacros([...ticked, ...(day.extra ?? []).map((food) => ({ macros: food }))]);
}

export const ACTIVE_WEEK_KEY = "mesotrack_diet_active_week_v1";

/** The diet week to show: the one picked last, or the newest. Browser only. */
export function activeDietWeek(data: DietSnapshot["data"], chosen?: number | null) {
  const weeks = getDietValue(data, "weeks") ?? [1];
  const wanted = chosen ?? Number(localStorage.getItem(ACTIVE_WEEK_KEY));
  return { weeks, week: weeks.includes(wanted) ? wanted : weeks[weeks.length - 1] };
}

/** Body stats and the meal plan for a week, or null before the diet is set up. */
export function dietPlan(data: DietSnapshot["data"], week: number) {
  const profile = getDietValue(data, "profile");
  if (!profile) return null;
  const stats = computeBodyStats({ ...DEFAULT_DIET_PROFILE, ...profile });
  const plan = buildDietPlanSnapshot(week, "raw", {
    kcal: stats.calories,
    p: stats.protein,
    c: stats.carbs,
    f: stats.fat,
  });
  return { stats, plan };
}

/** What's eaten and what the target is for today, the same numbers the Diet page opens with. */
export function dietToday(data: DietSnapshot["data"], now = new Date()) {
  const { week } = activeDietWeek(data);
  const diet = dietPlan(data, week);
  if (!diet) return null;
  const meals = plannedMeals(diet.plan, getDietValue(data, `swaps:${week}`) ?? NO_SWAPS);
  const day = getDietValue(data, `day:${week}:${now.getDay() + 1}`) ?? {};
  return { eaten: eatenMacros(meals, day), goal: diet.plan.targets };
}
