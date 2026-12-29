"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { DietPlanSnapshot, MacroTargets } from "@/lib/dietPlanEngine";
import FoodLog from "@/components/FoodLog";
import { getDietValue, setDietValue, type DietDay, type DietSnapshot, type ExtraFood } from "@/lib/dietStore";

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

const SWAP_GROUPS: Record<string, string[]> = {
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
    return Math.max(15, Math.round(raw / 5) * 5);
  }

  if (PROTEIN_SWAP_IDS.has(baseFoodId) && PROTEIN_SWAP_IDS.has(targetFoodId) && targetFood.p > 0) {
    const raw = (baseMacros.p / targetFood.p) * 100;
    return Math.max(15, Math.round(raw / 5) * 5);
  }

  return baseGrams;
}

const SWAP_CALORIE_LIMIT_OVER = 100;

// Day 1 is Sunday, the same week start as the workout tracker.
const DAYS = [
  { day: 1, label: "Sun" },
  { day: 2, label: "Mon" },
  { day: 3, label: "Tue" },
  { day: 4, label: "Wed" },
  { day: 5, label: "Thu" },
  { day: 6, label: "Fri" },
  { day: 7, label: "Sat" },
];
const NO_SWAPS: Record<string, string> = {};

const FOOD_MAP = new Map<string, LocalFoodItem>(BD_FOOD_DB.map((f) => [f.id, f]));

function Bar({ label, value, goal }: { label: string; value: number; goal: number }) {
  const pct = goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 w-full overflow-hidden rounded-full bg-field"
    >
      <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

function formatFoodAmount(foodId: string, displayName: string, grams: number): string {
  const lower = displayName.toLowerCase();
  if (foodId === "whole-egg" || (lower.includes("egg") && !lower.includes("white"))) {
    const count = Math.max(1, Math.round(grams / 50));
    return `${count} ${count === 1 ? "whole egg" : "whole eggs"} (${grams}g)`;
  }
  if (foodId === "egg-white" || lower.includes("egg white")) {
    const count = Math.max(1, Math.round(grams / 33));
    return `${count} ${count === 1 ? "egg white" : "egg whites"} (${grams}g)`;
  }
  return `${grams}g ${displayName}`;
}

function sumMacros(items: { macros: MacroTargets }[]): MacroTargets {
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

export function DailyDietTracker({
  week,
  plan,
  waterL,
  data,
}: {
  week: number;
  plan: DietPlanSnapshot;
  waterL: string;
  data: DietSnapshot["data"];
}) {
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDay() + 1);
  const swaps = getDietValue(data, `swaps:${week}`) ?? NO_SWAPS;
  const dayData = (day: number): DietDay => getDietValue(data, `day:${week}:${day}`) ?? {};
  const today = dayData(selectedDay);

  const setSwaps = (next: Record<string, string>) => setDietValue(`swaps:${week}`, next);
  const updateDay = (patch: DietDay) =>
    setDietValue(`day:${week}:${selectedDay}`, { ...today, ...patch });

  const meals = useMemo(
    () =>
      plan.meals.map((meal) => ({
        id: meal.id,
        title: meal.title.replace(/^Meal \d+ — /, ""),
        items: meal.items.map((item) => {
          const baseFoodId = resolveFood(undefined, item.label)?.id ?? "";
          const base: MacroTargets = { kcal: item.kcal, p: item.p, c: item.c, f: item.f };
          const swappedFood = FOOD_MAP.get(swaps[item.id] ?? "");
          const canSwap = Boolean(SWAP_GROUPS[baseFoodId]);
          if (!swappedFood || swappedFood.id === baseFoodId) {
            return { id: item.id, baseFoodId, foodId: baseFoodId, canSwap, name: item.label, grams: item.grams, macros: base };
          }
          const grams = computeSwappedGrams(baseFoodId, swappedFood.id, item.grams, base);
          return {
            id: item.id,
            baseFoodId,
            foodId: swappedFood.id,
            canSwap,
            name: swappedFood.name,
            grams,
            macros: {
              kcal: swappedFood.kcal * (grams / 100),
              p: swappedFood.p * (grams / 100),
              c: swappedFood.c * (grams / 100),
              f: swappedFood.f * (grams / 100),
            },
          };
        }),
      })),
    [plan.meals, swaps]
  );

  const allItems = meals.flatMap((m) => m.items);
  const goal = plan.targets;
  const dayLog = today.eaten ?? {};
  const extra = today.extra ?? [];
  const eaten = sumMacros([...allItems.filter((it) => dayLog[it.id]), ...extra.map((food) => ({ macros: food }))]);
  const allDone = allItems.every((it) => dayLog[it.id]);
  const overTarget = Math.round(sumMacros(allItems).kcal - goal.kcal);
  const hasSwaps = allItems.some((it) => it.foodId !== it.baseFoodId);

  function toggleItem(itemId: string) {
    updateDay({ eaten: { ...dayLog, [itemId]: !dayLog[itemId] } });
  }

  function cycleSwap(itemId: string, baseFoodId: string, currentFoodId: string) {
    const group = SWAP_GROUPS[baseFoodId];
    if (!group) return;
    setSwaps({ ...swaps, [itemId]: group[(group.indexOf(currentFoodId) + 1) % group.length] });
  }

  /** Foods added on any day, newest week first, to add again in one tap. */
  const recent = useMemo(() => {
    const seen = new Map<string, ExtraFood>();
    for (const key of Object.keys(data).filter((k) => k.startsWith("day:")).sort().reverse()) {
      for (const food of (data[key] as DietDay | null)?.extra ?? []) if (!seen.has(food.name)) seen.set(food.name, food);
    }
    return [...seen.values()].slice(0, 5);
  }, [data]);

  function setWholeDay(done: boolean) {
    updateDay({ eaten: done ? Object.fromEntries(allItems.map((it) => [it.id, true])) : {} });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-7 gap-1">
        {DAYS.map(({ day, label }) => {
          const active = day === selectedDay;
          const log = dayData(day).eaten ?? {};
          const done = allItems.filter((it) => log[it.id]).length;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedDay(day)}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl px-1.5 py-2.5 text-xs font-medium transition ${
                active ? "bg-panel text-fg" : "text-muted hover:text-fg"
              }`}
            >
              {label}
              <Bar label={`${label} meals eaten`} value={done} goal={allItems.length} />
            </button>
          );
        })}
      </div>

      <section aria-label="Eaten today" className="rounded-2xl bg-panel p-5">
        <p className="text-4xl font-bold tracking-tight tabular-nums-ui">
          {Math.round(eaten.kcal).toLocaleString()}
          <span className="ml-2 text-base font-normal tracking-normal text-muted">
            of {goal.kcal.toLocaleString()} kcal
          </span>
        </p>
        <div className="mt-5 grid grid-cols-3 gap-4">
          {(
            [
              ["Protein", eaten.p, goal.p],
              ["Carbs", eaten.c, goal.c],
              ["Fat", eaten.f, goal.f],
            ] as const
          ).map(([label, value, target]) => (
            <div key={label}>
              <p className="text-xs text-muted">{label}</p>
              <p className="mb-2 mt-0.5 text-sm font-semibold tabular-nums-ui">
                {Math.round(value)}
                <span className="font-normal text-muted"> / {target}g</span>
              </p>
              <Bar label={label} value={value} goal={target} />
            </div>
          ))}
        </div>
      </section>

      {hasSwaps && (
        <div className="flex items-center justify-between gap-3 text-sm text-muted">
          <span className={overTarget > SWAP_CALORIE_LIMIT_OVER ? "text-amber-300" : ""}>
            {overTarget > SWAP_CALORIE_LIMIT_OVER
              ? `Your swaps put the day ${overTarget} kcal over target.`
              : "Swaps apply to the whole week."}
          </span>
          <button type="button" onClick={() => setSwaps({})} className="shrink-0 cursor-pointer font-medium text-fg">
            Undo swaps
          </button>
        </div>
      )}

      {meals.map((meal) => (
        <section key={meal.id}>
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h2 className="text-base font-semibold">{meal.title}</h2>
            <span className="text-xs text-muted tabular-nums-ui">
              {Math.round(sumMacros(meal.items).kcal)} kcal
            </span>
          </div>
          <ul className="divide-y divide-line rounded-2xl bg-panel">
            {meal.items.map((it) => {
              const checked = Boolean(dayLog[it.id]);
              return (
                <li key={it.id} className="flex items-center gap-3 pr-4">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleItem(it.id)}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3.5 pl-4 text-left"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                        checked ? "border-accent bg-accent text-ink" : "border-white/30 text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-sm ${checked ? "text-muted line-through" : "text-fg"}`}>
                        {formatFoodAmount(it.foodId, it.name, it.grams)}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted tabular-nums-ui">
                        {Math.round(it.macros.p)}P · {Math.round(it.macros.c)}C · {Math.round(it.macros.f)}F
                      </span>
                    </span>
                  </button>
                  {it.canSwap && (
                    <button
                      type="button"
                      aria-label={`Swap ${it.name}`}
                      onClick={() => cycleSwap(it.id, it.baseFoodId, it.foodId)}
                      className="shrink-0 cursor-pointer py-2 text-xs font-medium text-muted transition hover:text-fg"
                    >
                      Swap
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <FoodLog key={`${week}:${selectedDay}`} foods={extra} recent={recent} onChange={(next) => updateDay({ extra: next })} />

      <button
        type="button"
        onClick={() => setWholeDay(!allDone)}
        className={`cursor-pointer rounded-xl px-5 py-3.5 text-sm font-semibold transition ${
          allDone ? "bg-panel text-muted hover:text-fg" : "bg-accent text-ink hover:brightness-110"
        }`}
      >
        {allDone ? "Untick all meals" : "Mark all meals eaten"}
      </button>

      <details className="rounded-2xl bg-panel px-5 py-4">
        <summary className="cursor-pointer text-sm font-medium">Log weight &amp; waist</summary>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {(
            [
              ["weightKg", "Weight (kg)"],
              ["waistIn", "Waist (in)"],
            ] as const
          ).map(([field, label]) => (
            <label key={field} className="flex flex-col gap-1.5 text-xs text-muted">
              {label}
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={today[field] ?? ""}
                onChange={(e) => updateDay({ [field]: e.target.value })}
                className="w-full rounded-xl border border-line bg-field px-3 py-2.5 text-base text-fg outline-none focus:border-accent sm:text-sm"
              />
            </label>
          ))}
        </div>
      </details>

      <div className="flex items-start justify-between gap-4 text-xs text-muted">
        <p>Weigh meat and fish raw, rice cooked. Aim for {waterL}L of water.</p>
        <Link href="/app/diet/tools" className="shrink-0 font-medium text-fg">Tools ›</Link>
      </div>
    </div>
  );
}
