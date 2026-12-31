import { FOOD_GROUPS, type FoodGroup } from "@/data/foodGroups";
import { easyGrams, foodMacros, type PlanFood } from "@/lib/dietPlanEngine";
import { BD_LIST, type Food } from "@/lib/foods";

/** Where to look next when a food's own group isn't enough. */
const RELATED: Record<FoodGroup, FoodGroup[]> = {
  vegetable: ["leaf", "vegDish"],
  leaf: ["vegetable", "vegDish"],
  salad: ["vegetable"],
  fish: ["meat", "egg", "plantProtein"],
  meat: ["fish", "egg", "plantProtein"],
  egg: ["meat", "fish", "plantProtein"],
  plantProtein: ["egg", "meat", "fish", "dal"],
  dal: ["plantProtein", "egg"],
  staple: ["cereal"],
  cereal: ["staple"],
  fruit: [],
  nut: ["oil"],
  oil: ["nut"],
  dairy: ["egg"],
  fishDish: ["meatDish", "eggDish"],
  meatDish: ["fishDish", "eggDish"],
  eggDish: ["egg", "fishDish", "meatDish"],
  vegDish: ["vegetable"],
  riceDish: ["staple"],
  bread: ["staple"],
  snack: ["fruit", "nut"],
  sweet: ["fruit"],
  drink: [],
};
/** Which number to keep the same: 1 is protein, 2 is carbs, 0 is calories. Vegetables keep their weight. */
const KEEP: Partial<Record<FoodGroup, 0 | 1 | 2 | "weight">> = {
  vegetable: "weight", leaf: "weight", salad: "weight", vegDish: "weight", drink: "weight",
  fish: 1, meat: 1, egg: 1, plantProtein: 1, fishDish: 1, meatDish: 1, eggDish: 1,
  staple: 2, cereal: 2, riceDish: 2, bread: 2,
};

const byName = new Map(BD_LIST.map((f) => [f.name, f]));
const groups = Object.entries(FOOD_GROUPS) as [FoodGroup, readonly string[]][];
const groupOf = (name: string) => groups.find(([, names]) => names.includes(name))?.[0];

/** How different two foods are per 100 g: where the calories come from, and how filling they are. */
function difference(a: number[], b: number[]) {
  const shape = ([kcal, p, c, f]: number[]) => [(p * 4) / (kcal || 1), (c * 4) / (kcal || 1), (f * 9) / (kcal || 1), Math.log(kcal + 5) / 2];
  const other = shape(b);
  return shape(a).reduce((sum, n, i) => sum + (n - other[i]) ** 2, 0);
}

/** The group a food belongs to. Foods from the big list go with the Bangladeshi food most like them. */
export function groupFor(food: Pick<PlanFood, "name" | "per">): FoodGroup {
  const own = groupOf(food.name);
  if (own) return own;
  let best: { group: FoodGroup; far: number } | null = null;
  for (const [group, names] of groups) {
    for (const name of names) {
      const known = byName.get(name);
      const far = known ? difference(food.per, [known.kcal, known.p, known.c, known.f]) : Infinity;
      if (!best || far < best.far) best = { group, far };
    }
  }
  return best!.group;
}

/** A new food in a portion that does the same job as the old one. */
export function insteadOf(old: PlanFood, food: Food): PlanFood {
  const per: PlanFood["per"] = [food.kcal, food.p, food.c, food.f];
  const keep = KEEP[groupFor(old)] ?? 0;
  let grams = old.grams;
  if (keep !== "weight" || food.kcal > 250) {
    // Rice instead of fish can't match the protein, so it matches the calories.
    const by = keep === "weight" || per[keep] < old.per[keep] * 0.2 || per[keep] < 4 ? 0 : keep;
    grams = per[by] > 0 ? (old.grams * old.per[by]) / per[by] : old.grams;
  }
  return { name: food.name, per, grams: easyGrams(Math.min(800, Math.max(5, grams)), food.name) };
}

/** Foods that fit in the same place, the closest kind first. */
export function similarFoods(old: PlanFood, limit = 14): PlanFood[] {
  const group = groupFor(old);
  const names = [...new Set([group, ...RELATED[group]].flatMap((g) => [...FOOD_GROUPS[g]]))];
  const max = Math.max(150, foodMacros(old).kcal * 2.5);
  return names
    .flatMap((name) => {
      const food = name === old.name ? undefined : byName.get(name);
      return food ? [insteadOf(old, food)] : [];
    })
    .filter((food) => foodMacros(food).kcal <= max)
    .slice(0, limit);
}
