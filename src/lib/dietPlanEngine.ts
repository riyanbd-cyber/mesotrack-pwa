export interface MacroTargets {
  kcal: number;
  p: number;
  c: number;
  f: number;
}

/** kcal, protein, carbs and fat in 100 g. */
export type Per100 = [kcal: number, p: number, c: number, f: number];
export type PlanFood = { name: string; grams: number; per: Per100 };
export type PlanItem = PlanFood & { id: string };
export type PlanMeal = { id: string; title: string; items: PlanItem[] };
export type DietPlanSnapshot = { targets: MacroTargets; meals: PlanMeal[] };

const item = (id: string, name: string, grams: number, ...per: Per100): PlanItem => ({ id, name, grams, per });

/** The everyday plan everyone starts from. Names and numbers match src/data/bdFoods.ts. */
const BASE_MEALS: PlanMeal[] = [
  {
    id: "meal-1",
    title: "Breakfast",
    items: [
      item("m1-eggs", "Whole egg, raw", 150, 143, 12.6, 0.7, 9.5),
      item("m1-oats", "Oats (dry)", 60, 380, 13, 67, 7),
      item("m1-banana", "Banana (kola)", 120, 89, 1.1, 23, 0.3),
      item("m1-almonds", "Almonds", 15, 579, 21, 22, 50),
    ],
  },
  {
    id: "meal-2",
    title: "Lunch",
    items: [
      item("m2-chicken", "Chicken breast, raw (skinless)", 180, 120, 23, 0, 2.6),
      item("m2-rice", "White rice (cooked)", 220, 130, 2.7, 28, 0.3),
      item("m2-lau", "Bottle gourd (lau)", 150, 15, 0.6, 3.4, 0.1),
      item("m2-oil", "Cooking oil (soybean)", 5, 884, 0, 0, 100),
    ],
  },
  {
    id: "meal-3",
    title: "Afternoon / Pre-Workout",
    items: [
      item("m3-bread", "Brown bread", 60, 247, 9, 44, 3.2),
      item("m3-guava", "Guava (peyara)", 150, 68, 2.6, 14, 1),
      item("m3-peanuts", "Peanuts / china badam", 15, 567, 26, 16, 49),
    ],
  },
  {
    id: "meal-4",
    title: "Dinner",
    items: [
      item("m4-rui", "Rui fish, raw", 180, 112, 19, 0, 3.5),
      item("m4-rice", "White rice (cooked)", 200, 130, 2.7, 28, 0.3),
      item("m4-cucumber", "Cucumber (shosha)", 100, 15, 0.7, 3.6, 0.1),
      item("m4-oil", "Mustard oil (shorisher tel)", 5, 884, 0, 0, 100),
    ],
  },
];

/** The same idea for a day of fasting. Small things that go with iftar stay as they are. */
const RAMADAN_MEALS: PlanMeal[] = [
  {
    id: "ramadan-sehri",
    title: "Sehri",
    items: [
      item("rs-rice", "White rice (cooked)", 200, 130, 2.7, 28, 0.3),
      item("rs-rui", "Rui fish, raw", 120, 112, 19, 0, 3.5),
      item("rs-dal", "Thick dal (masoor/moong)", 150, 116, 9, 20, 0.4),
      item("rs-doi", "Unsweetened curd / doi", 150, 61, 3.5, 4.7, 3.3),
      item("rs-banana", "Banana (kola)", 120, 89, 1.1, 23, 0.3),
    ],
  },
  {
    id: "ramadan-iftar",
    title: "Iftar",
    items: [
      item("ri-dates", "Dates (khejur)", 24, 277, 1.8, 75, 0.2),
      item("ri-chola", "Chola / boot (boiled)", 100, 164, 8.9, 27.4, 2.6),
      item("ri-egg", "Boiled egg", 100, 155, 12.6, 1.1, 10.6),
      item("ri-piyaju", "Piyaju", 25, 304, 9, 26.4, 18.8),
      item("ri-papaya", "Papaya (pepe)", 150, 43, 0.5, 11, 0.3),
    ],
  },
  {
    id: "ramadan-dinner",
    title: "Dinner",
    items: [
      item("rd-rice", "White rice (cooked)", 200, 130, 2.7, 28, 0.3),
      item("rd-chicken", "Chicken breast, raw (skinless)", 180, 120, 23, 0, 2.6),
      item("rd-lau", "Bottle gourd (lau)", 150, 15, 0.6, 3.4, 0.1),
      item("rd-oil", "Cooking oil (soybean)", 10, 884, 0, 0, 100),
    ],
  },
];
const RAMADAN_KEEP = ["ri-dates", "ri-egg", "ri-piyaju"];

const EGG_GRAMS = 50;
/** Whole eggs, by name. Not egg dishes, which are weighed. */
export const isEgg = (name: string) => /^(whole egg|boiled egg)/i.test(name);

/** The smallest change people can weigh easily: a whole egg, 5 g of oil or nuts, otherwise 10 g. */
export const gramStep = (grams: number, food: string) => (isEgg(food) ? EGG_GRAMS : grams < 20 ? 5 : 10);

/** Rounds to an amount people can weigh easily. */
export function easyGrams(grams: number, food: string): number {
  const step = gramStep(grams, food);
  return Math.max(step, Math.round(grams / step) * step);
}

export function foodMacros({ grams, per }: Pick<PlanFood, "grams" | "per">): MacroTargets {
  const x = grams / 100;
  return { kcal: per[0] * x, p: per[1] * x, c: per[2] * x, f: per[3] * x };
}

export function addUp(list: MacroTargets[]): MacroTargets {
  return list.reduce(
    (sum, m) => ({ kcal: sum.kcal + m.kcal, p: sum.p + m.p, c: sum.c + m.c, f: sum.f + m.f }),
    { kcal: 0, p: 0, c: 0, f: 0 }
  );
}

type Kind = "protein" | "carb" | "fat" | "light";
/** What a food mostly gives. Vegetables and other light foods barely move the numbers. */
export function foodKind([kcal, p, , f]: Per100): Kind {
  if (kcal < 45) return "light";
  if (p * 4 >= kcal * 0.33) return "protein";
  return f * 9 > kcal * 0.5 ? "fat" : "carb";
}

/** How far a day is from its targets. Calories and protein matter most; `rest` is how much carbs and fat count. */
function miss(day: MacroTargets, t: MacroTargets, rest = 1) {
  const off = (a: number, b: number) => ((a - b) / Math.max(b, 1)) ** 2;
  return off(day.kcal, t.kcal) * 4 + off(day.p, t.p) * 2 + (off(day.c, t.c) + off(day.f, t.f)) * rest;
}

const MIN_SHARE = 0.25;
const MAX_SHARE = 4;

/**
 * Changes portions until the day meets the targets. Foods of the same kind grow and shrink together, so meals keep
 * their shape. Vegetables stay as they are, and so does anything in `keep`. The last part is how small and how big a
 * portion may get, as a share of what it was.
 */
export function fitToTarget<T extends PlanItem>(items: T[], targets: MacroTargets, keep: string[] = [], [least, most] = [MIN_SHARE, MAX_SHARE]): T[] {
  const list = items.map((it) => ({ ...it }));
  const movable = list.flatMap((it, i) => {
    const kind = foodKind(it.per);
    return kind === "light" || keep.includes(it.id) || it.grams <= 0 ? [] : [{ i, kind, from: it.grams }];
  });
  const day = addUp(list.map(foodMacros));

  /** Zero when every food of a kind changed by the same share. */
  function uneven() {
    let total = 0;
    for (const kind of ["protein", "carb", "fat"]) {
      const shares = movable.filter((m) => m.kind === kind).map((m) => Math.log(list[m.i].grams / m.from));
      const mean = shares.reduce((a, b) => a + b, 0) / (shares.length || 1);
      for (const s of shares) total += (s - mean) ** 2;
    }
    return total * 0.05;
  }
  const move = (i: number, by: number) => {
    const { per } = list[i];
    list[i].grams += by;
    day.kcal += (per[0] * by) / 100;
    day.p += (per[1] * by) / 100;
    day.c += (per[2] * by) / 100;
    day.f += (per[3] * by) / 100;
  };
  const steps = () =>
    movable.flatMap(({ i, from }) => {
      const { grams, name } = list[i];
      return [gramStep(grams, name), -gramStep(grams - 1, name)]
        .filter((by) => grams + by >= Math.max(5, from * least) && grams + by <= from * most)
        .map((by) => ({ i, by }));
    });

  for (let round = 0; round < 400; round++) {
    const now = miss(day, targets) + uneven();
    let best: { i: number; by: number }[] | null = null;
    let lowest = now - 1e-7;
    const tryMoves = (moves: { i: number; by: number }[]) => {
      moves.forEach((m) => move(m.i, m.by));
      const score = miss(day, targets) + uneven();
      moves.forEach((m) => move(m.i, -m.by));
      if (score < lowest) {
        lowest = score;
        best = moves;
      }
    };
    const single = steps();
    single.forEach((m) => tryMoves([m]));
    // Only when no single change helps: one food up while another goes down.
    for (const a of single) for (const b of single) if (a.i < b.i) tryMoves([a, b]);
    if (!best) break;
    (best as { i: number; by: number }[]).forEach((m) => move(m.i, m.by));
  }
  return list;
}

export type Fix = { id: string; name: string; from: number; to: number; day: MacroTargets };

/** The one portion change that brings a day closest to its targets, or null when none helps much. */
export function bestFix(items: PlanItem[], targets: MacroTargets, keep: string[] = []): Fix | null {
  const day = addUp(items.map(foodMacros));
  const now = miss(day, targets, 0.1);
  let best: (Fix & { score: number }) | null = null;
  for (const it of items) {
    if (keep.includes(it.id) || foodKind(it.per) === "light") continue;
    const rest = addUp(items.filter((o) => o.id !== it.id).map(foodMacros));
    for (const share of [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.1, 1.2, 1.3, 1.4, 1.5, 1.75, 2]) {
      const to = easyGrams(it.grams * share, it.name);
      if (to === it.grams) continue;
      const next = addUp([rest, foodMacros({ grams: to, per: it.per })]);
      // Never fixes the calories by taking away protein the day needs.
      if (to < it.grams && next.p < targets.p && foodKind(it.per) === "protein") continue;
      const score = miss(next, targets, 0.1);
      if (score < now * 0.75 && (!best || score < best.score)) best = { id: it.id, name: it.name, from: it.grams, to, day: next, score };
    }
  }
  return best && { id: best.id, name: best.name, from: best.from, to: best.to, day: best.day };
}

const made = new Map<string, PlanMeal[]>();

/** The everyday plan with its portions set for these targets. */
export function buildMeals(targets: MacroTargets, ramadan = false): PlanMeal[] {
  const key = [ramadan, targets.kcal, targets.p, targets.c, targets.f].join("-");
  let meals = made.get(key);
  if (!meals) {
    meals = ramadan ? fitMeals(RAMADAN_MEALS, targets, RAMADAN_KEEP) : fitMeals(BASE_MEALS, targets);
    made.set(key, meals);
  }
  return meals;
}

/** Someone's own meals, with the portions changed when the targets are no longer the ones they were made for. */
export function resizeMeals(meals: PlanMeal[], madeFor: MacroTargets | undefined, targets: MacroTargets): PlanMeal[] {
  if (!madeFor || (["kcal", "p", "c", "f"] as const).every((k) => madeFor[k] === targets[k])) return meals;
  if (last?.meals === meals && last.targets.kcal === targets.kcal && last.targets.p === targets.p && last.targets.c === targets.c && last.targets.f === targets.f) {
    return last.made;
  }
  const fitted = fitMeals(meals, targets);
  last = { meals, targets, made: fitted };
  return fitted;
}
let last: { meals: PlanMeal[]; targets: MacroTargets; made: PlanMeal[] } | null = null;

export function fitMeals(meals: PlanMeal[], targets: MacroTargets, keep: string[] = []): PlanMeal[] {
  const sized = new Map(fitToTarget(meals.flatMap((m) => m.items), targets, keep).map((it) => [it.id, it]));
  return meals.map((m) => ({ ...m, items: m.items.map((it) => sized.get(it.id)!) }));
}
