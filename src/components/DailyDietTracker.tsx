"use client";

import { useEffect, useMemo, useState } from "react";

import {
  type DietPlanSnapshot,
  type MacroTargets,
  type WeightBasis,
  sumMeals,
} from "@/lib/dietPlanEngine";

type LocalFoodItem = {
  id: string;
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
};

const BD_FOOD_DB: LocalFoodItem[] = [
  { id: "chicken-breast", name: "Chicken breast (boneless, skinless)", kcal: 165, p: 31, c: 0, f: 3.6 },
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

function calcMacros(food: LocalFoodItem, grams: number) {
  const factor = grams / 100;
  return {
    kcal: food.kcal * factor,
    p: food.p * factor,
    c: food.c * factor,
    f: food.f * factor,
  };
}

const STARTER_MEALS = [
  {
    id: "m1",
    title: "Meal 1 — Breakfast",
    subtitle: "Morning eggs, oats, banana & almonds",
    items: [
      { id: "m1-1", foodId: "whole-egg", grams: 150 },
      { id: "m1-2", foodId: "oats", grams: 60 },
      { id: "m1-3", foodId: "banana", grams: 120 },
      { id: "m1-4", foodId: "almonds", grams: 15 },
    ],
  },
  {
    id: "m2",
    title: "Meal 2 — Lunch",
    subtitle: "Midday protein, rice & greens",
    items: [
      { id: "m2-1", foodId: "chicken-breast", grams: 200 },
      { id: "m2-2", foodId: "white-rice", grams: 250 },
      { id: "m2-3", foodId: "cucumber", grams: 100 },
      { id: "m2-4", foodId: "mustard-oil", grams: 5 },
    ],
  },
  {
    id: "m3",
    title: "Meal 3 — Pre-Workout",
    subtitle: "Fast fuel before lifting",
    items: [
      { id: "m3-1", foodId: "brown-bread", grams: 70 },
      { id: "m3-2", foodId: "peanut-butter", grams: 16 },
      { id: "m3-3", foodId: "banana", grams: 110 },
    ],
  },
  {
    id: "m4",
    title: "Meal 4 — Dinner",
    subtitle: "Evening recovery plate",
    items: [
      { id: "m4-1", foodId: "rui-fish", grams: 180 },
      { id: "m4-2", foodId: "white-rice", grams: 200 },
      { id: "m4-3", foodId: "cucumber", grams: 100 },
      { id: "m4-4", foodId: "mustard-oil", grams: 5 },
    ],
  },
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

// --- SWAP COMPENSATION & +100 KCAL LIMITER ---
const DAILY_OIL_FLOOR_GRAMS = 8;
const SWAP_CALORIE_LIMIT_OVER = 100;
const EGG_BLEND_SWAP_ID = "egg-blend";

type MacroTotals = { kcal: number; p: number; c: number; f: number };

function applyDailyOilFloor(
  meals: ReadonlyArray<{
    readonly items?: ReadonlyArray<{
      readonly id: string;
      readonly foodId?: string;
      readonly grams: number;
      readonly macros?: Partial<MacroTotals>;
    }>;
  }>,
  floorGrams: number = DAILY_OIL_FLOOR_GRAMS
) {
  const oilRows: Array<{ mealIdx: number; itemIdx: number; grams: number }> = [];
  let totalOil = 0;

  meals.forEach((meal, mealIdx) => {
    (meal.items ?? []).forEach((item, itemIdx) => {
      const isOil =
        item.foodId === "cooking-oil" ||
        item.foodId === "mustard-oil" ||
        item.id.includes("oil");
      if (isOil) {
        oilRows.push({ mealIdx, itemIdx, grams: item.grams });
        totalOil += item.grams;
      }
    });
  });

  if (totalOil <= floorGrams || oilRows.length === 0) {
    return { meals, oilTrimmed: 0, totalOil };
  }

  const maxTrim = Math.min(2, totalOil - floorGrams);
  let remainingTrim = maxTrim;

  const nextMeals = meals.map((m) => ({ ...m, items: (m.items ?? []).map((it) => ({ ...it, macros: { kcal: Number(it.macros?.kcal ?? 0), p: Number(it.macros?.p ?? 0), c: Number(it.macros?.c ?? 0), f: Number(it.macros?.f ?? 0) } })) }));
  for (let i = oilRows.length - 1; i >= 0 && remainingTrim > 0; i--) {
    const ref = oilRows[i];
    const targetItem = nextMeals[ref.mealIdx].items[ref.itemIdx];
    const trimHere = Math.min(remainingTrim, targetItem.grams);
    const nextGrams = Math.max(0, targetItem.grams - trimHere);
    const ratio = targetItem.grams > 0 ? nextGrams / targetItem.grams : 1;
    targetItem.grams = nextGrams;
    targetItem.macros = {
      kcal: Number(targetItem.macros?.kcal ?? 0) * ratio,
      p: Number(targetItem.macros?.p ?? 0) * ratio,
      c: Number(targetItem.macros?.c ?? 0) * ratio,
      f: Number(targetItem.macros?.f ?? 0) * ratio,
    };
    remainingTrim -= trimHere;
  }

  return {
    meals: nextMeals,
    oilTrimmed: maxTrim - remainingTrim,
    totalOil: totalOil - (maxTrim - remainingTrim),
  };
}

function computeEggBlendForProtein(targetProtein: number) {
  // 1 whole egg (~6.3g P, ~4.8g F, ~72 kcal) + egg whites (~11g P, ~0g F, ~52 kcal per 100g)
  const wholeEggs = 1;
  const wholeEggProtein = 6.3;
  const remainingProtein = Math.max(0, targetProtein - wholeEggProtein);
  const whiteGrams = Math.max(0, Math.round((remainingProtein / 11) * 100 / 5) * 5);
  const wholeEggGrams = wholeEggs * 55;
  const totalGrams = wholeEggGrams + whiteGrams;

  return {
    grams: totalGrams,
    label: `Egg-white blend (${wholeEggs} whole egg + ${whiteGrams}g whites)`,
    macros: {
      kcal: wholeEggs * 72 + whiteGrams * 0.52,
      p: wholeEggProtein + whiteGrams * 0.11,
      c: 0.4 + whiteGrams * 0.007,
      f: wholeEggs * 4.8,
    },
  };
}

if (typeof SWAP_GROUPS !== "undefined") {
  for (const key of ["chicken-breast", "rui-fish", "whole-egg"]) {
    if (SWAP_GROUPS[key] && !SWAP_GROUPS[key].includes(EGG_BLEND_SWAP_ID)) {
      SWAP_GROUPS[key] = [...SWAP_GROUPS[key], EGG_BLEND_SWAP_ID];
    }
  }
}
const DAYS = [1, 2, 3, 4, 5, 6, 7];
type WeekLog = Record<number, Record<string, boolean>>;
type SwapMap = Record<string, string>;
type CheckInEntry = { weightKg?: string; waistIn?: string };
type CheckInMap = Record<number, CheckInEntry>;

const FOOD_MAP = new Map<string, LocalFoodItem>(BD_FOOD_DB.map((f) => [f.id, f]));

function MacroBar({
  label,
  current,
  goal,
  tolerance,
  barClass,
}: {
  label: string;
  current: number;
  goal: number;
  tolerance: number;
  barClass: string;
}) {
  const pct = goal > 0 ? Math.min(100, Math.round((current / goal) * 100)) : 0;
  const inZone = Math.abs(current - goal) <= tolerance;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-zinc-400">
          {label}
        </span>
        <span className="tabular-nums text-zinc-200">
          <strong className="text-white">{Math.round(current)}g</strong>
          <span className="text-zinc-500"> / {Math.round(goal)}g</span>
          {inZone && (
            <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              In Zone
            </span>
          )}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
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

export function DailyDietTracker({
  week = 1,
  targetMacros,
  plan,
}: {
  week?: number;
  targetMacros?: MacroTargets;
  plan?: DietPlanSnapshot;
}) {
  const logKey = `mesotrack_diet_log_week_${week}`;
  const swapKey = `mesotrack_diet_swaps_week_${week}`;
  const checkInKey = `mesotrack_diet_checkin_week_${week}`;

  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [basis, setBasis] = useState<WeightBasis>(plan?.basis ?? "raw");
  const [weekLog, setWeekLog] = useState<WeekLog>({});
  const [swaps, setSwaps] = useState<SwapMap>({});
  const [checkIns, setCheckIns] = useState<CheckInMap>({});
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const rawLog = window.localStorage.getItem(logKey);
      const rawSwaps = window.localStorage.getItem(swapKey);
      const rawCheck = window.localStorage.getItem(checkInKey);
      setWeekLog(rawLog ? (JSON.parse(rawLog) as WeekLog) : {});
      setSwaps(rawSwaps ? (JSON.parse(rawSwaps) as SwapMap) : {});
      setCheckIns(rawCheck ? (JSON.parse(rawCheck) as CheckInMap) : {});
    } catch {
      setWeekLog({});
      setSwaps({});
      setCheckIns({});
    }
    setHydrated(true);
  }, [logKey, swapKey, checkInKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(logKey, JSON.stringify(weekLog));
      window.localStorage.setItem(swapKey, JSON.stringify(swaps));
      window.localStorage.setItem(checkInKey, JSON.stringify(checkIns));
    } catch {}
  }, [weekLog, swaps, checkIns, logKey, swapKey, checkInKey, hydrated]);

  const activeMeals = plan?.meals ?? STARTER_MEALS;
  const activeGoal: MacroTargets =
    plan?.targets ??
    targetMacros ??
    sumMeals(activeMeals as unknown as Parameters<typeof sumMeals>[0]);

  const basisFactor = basis === "cooked" ? 0.78 : 1;

  const resolvedMeals = useMemo(
    () =>
      activeMeals.map((meal) => ({
        ...meal,
        resolved: meal.items.map((it, idx) => {
          const rec = it as unknown as {
            id?: string;
            foodId?: string;
            name?: string;
            label?: string;
            grams?: number;
            p?: number;
            c?: number;
            f?: number;
            kcal?: number;
            macros?: { kcal?: number; p?: number; c?: number; f?: number };
          };
          const itemId = rec.id ?? `${meal.id}-${idx}`;
          const rawLabel = rec.label ?? rec.name ?? rec.foodId ?? "Meal item";
          const detectedFood = resolveFood(rec.foodId, rawLabel);
          const baseFoodId = detectedFood?.id ?? rec.foodId ?? "";
          const swappedId = swaps[itemId];
          const swappedFood = swappedId ? FOOD_MAP.get(swappedId) ?? null : null;

          const baseGrams = rec.grams ?? 100;
          const baseMacros = {
            kcal: rec.kcal ?? rec.macros?.kcal ?? 0,
            p: rec.p ?? rec.macros?.p ?? 0,
            c: rec.c ?? rec.macros?.c ?? 0,
            f: rec.f ?? rec.macros?.f ?? 0,
          };

          const effectiveBaseGrams = swappedFood
            ? computeSwappedGrams(baseFoodId, swappedId!, baseGrams, baseMacros)
            : baseGrams;

          const grams = Math.round(effectiveBaseGrams * basisFactor);
          const scale = baseGrams > 0 ? (baseGrams * basisFactor) / baseGrams : 1;

          const macros = swappedFood
            ? {
                kcal: swappedFood.kcal * (grams / 100),
                p: swappedFood.p * (grams / 100),
                c: swappedFood.c * (grams / 100),
                f: swappedFood.f * (grams / 100),
              }
            : {
                kcal: baseMacros.kcal * scale,
                p: baseMacros.p * scale,
                c: baseMacros.c * scale,
                f: baseMacros.f * scale,
              };

          const displayName = swappedFood ? swappedFood.name : rawLabel;
          const canSwap = Boolean(baseFoodId && SWAP_GROUPS[baseFoodId]);
          const swapNote = swappedFood
            ? CARB_SWAP_IDS.has(baseFoodId) && CARB_SWAP_IDS.has(swappedId!)
              ? `Matched ~${Math.round(baseMacros.c)}C`
              : PROTEIN_SWAP_IDS.has(baseFoodId) && PROTEIN_SWAP_IDS.has(swappedId!)
              ? `Matched ~${Math.round(baseMacros.p)}P`
              : null
            : null;

          return {
            id: itemId,
            foodId: swappedId ?? baseFoodId,
            baseFoodId,
            canSwap,
            grams,
            displayName,
            macros,
            swapNote,
          };
        }),
      })),
    [activeMeals, swaps, basisFactor]
  );

  const allItems = useMemo(
    () => resolvedMeals.flatMap((m) => m.resolved),
    [resolvedMeals]
  );

  function getDayStats(day: number) {
    const map = weekLog[day] || {};
    const consumed = { kcal: 0, p: 0, c: 0, f: 0 };
    let checked = 0;
    for (const it of allItems) {
      if (map[it.id]) {
        checked += 1;
        consumed.kcal += it.macros.kcal;
        consumed.p += it.macros.p;
        consumed.c += it.macros.c;
        consumed.f += it.macros.f;
      }
    }
    const adherencePct = allItems.length
      ? Math.round((checked / allItems.length) * 100)
      : 0;
    const kcalInZone =
      goal.kcal > 0 && Math.abs(consumed.kcal - goal.kcal) <= goal.kcal * 0.05;
    const proteinInZone = Math.abs(consumed.p - goal.p) <= 10;
    const zoneScore =
      adherencePct === 100 || (kcalInZone && proteinInZone)
        ? Math.max(adherencePct, 95)
        : adherencePct;
    return { consumed, adherencePct, zoneScore, kcalInZone, proteinInZone };
  }

  const goal = activeGoal;
  const current = getDayStats(selectedDay);
  const weeklyAvg = Math.round(
    DAYS.reduce((acc, d) => acc + getDayStats(d).zoneScore, 0) / DAYS.length
  );

  const proteinGap = Math.max(0, Math.round(goal.p - current.consumed.p));
  const kcalGap = Math.max(0, Math.round(goal.kcal - current.consumed.kcal));
  const nextMealFix =
    proteinGap > 0
      ? `Next-meal fix: add ~${Math.max(3, Math.ceil(proteinGap / 6))} egg whites or ${Math.round(proteinGap / 0.23)}g chicken breast to close protein.`
      : kcalGap > 120
      ? `Next-meal fix: add ~${Math.round(kcalGap / 1.3)}g cooked white rice to stay in your calorie zone.`
      : "On target — hold this rhythm through your next check-in.";

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const ringOffset =
    circumference - (current.zoneScore / 100) * circumference;

  function toggleItem(itemId: string) {
    setWeekLog((prev) => ({
      ...prev,
      [selectedDay]: {
        ...(prev[selectedDay] || {}),
        [itemId]: !prev[selectedDay]?.[itemId],
      },
    }));
  }

  function cycleSwap(itemId: string, baseFoodId: string, currentFoodId: string) {
    const group = SWAP_GROUPS[baseFoodId];
    if (!group || group.length < 2) return;
    const idx = group.indexOf(currentFoodId);
    const nextFoodId = group[(idx + 1) % group.length];
    setSwaps((prev) => ({ ...prev, [itemId]: nextFoodId }));
  }

  function setWholeDay(done: boolean) {
    const nextDay: Record<string, boolean> = {};
    if (done) {
      for (const it of allItems) nextDay[it.id] = true;
    }
    setWeekLog((prev) => ({ ...prev, [selectedDay]: nextDay }));
  }

  const activeCheckIn = checkIns[selectedDay] || {};

  const plannedDayStats = useMemo(() => {
    const baseList = Array.isArray(resolvedMeals) ? resolvedMeals : [];
    const totals = baseList.reduce(
      (acc: { kcal: number; p: number; c: number; f: number }, meal: any) => {
        const items = Array.isArray(meal?.resolved)
          ? meal.resolved
          : Array.isArray(meal?.items)
          ? meal.items
          : [];
        for (const it of items) {
          const m = it?.macros ?? it ?? {};
          const pVal = Number(m.p ?? m.protein ?? it?.p ?? 0);
          const cVal = Number(m.c ?? m.carbs ?? it?.c ?? 0);
          const fVal = Number(m.f ?? m.fat ?? it?.f ?? 0);
          const kVal = Number(m.kcal ?? it?.kcal ?? pVal * 4 + cVal * 4 + fVal * 9);
          acc.kcal += kVal;
          acc.p += pVal;
          acc.c += cVal;
          acc.f += fVal;
        }
        return acc;
      },
      { kcal: 0, p: 0, c: 0, f: 0 }
    );
    const oilRes = applyDailyOilFloor(baseList, DAILY_OIL_FLOOR_GRAMS);
    const targetKcal = Math.round(goal?.kcal ?? 2167);
    const deltaKcal = Math.round(totals.kcal - targetKcal);
    const swapKeys =
      typeof swaps !== "undefined" && swaps !== null ? Object.keys(swaps) : [];
    const hasAnySwap = swapKeys.length > 0;
    const exceedsLimiter = deltaKcal > SWAP_CALORIE_LIMIT_OVER;
    return {
      oilTrimmed: oilRes?.oilTrimmed ?? 0,
      totalOil: oilRes?.totalOil ?? 0,
      targetKcal,
      deltaKcal,
      exceedsLimiter,
      hasAnySwap,
      kcal: totals.kcal,
      p: totals.p,
      c: totals.c,
      f: totals.f,
    };
  }, [resolvedMeals, 2167, typeof swaps === "undefined" ? null : swaps]);

  return (
    <div className="space-y-5">
      {/* HERO ACCOUNTABILITY */}
      <div className="relative overflow-hidden rounded-3xl border border-emerald-400/25 bg-gradient-to-br from-[#0c1d17] via-[#070e0c] to-[#050707] p-6 shadow-[0_24px_70px_-28px_rgba(16,185,129,0.45)]">
        <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-emerald-400/15 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112">
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="8"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold tabular-nums text-white">
                  {current.zoneScore}%
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                  Zone Score
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                  Week {week} · {weeklyAvg}% 7-Day Trend
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setBasis((b) => (b === "raw" ? "cooked" : "raw"))
                  }
                  className="rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-200 transition hover:border-emerald-400/50 cursor-pointer"
                >
                  Basis: {basis}
                </button>
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-white">
                {Math.round(current.consumed.kcal)}{" "}
                <span className="text-sm font-normal text-zinc-400">
                  / {Math.round(goal.kcal)} kcal (±5% zone) · Swapped plan: {Math.round(plannedDayStats.kcal).toLocaleString()} kcal ({plannedDayStats.deltaKcal >= 0 ? "+" : ""}{plannedDayStats.deltaKcal} kcal)
                </span>
              </h2>
              <p className="max-w-xl text-xs text-emerald-200/85">
                {nextMealFix}
              </p>
            </div>
          </div>

          <div className="grid w-full gap-2.5 lg:max-w-xs">
            <MacroBar
              label="Protein"
              current={current.consumed.p}
              goal={goal.p}
              tolerance={10}
              barClass="bg-gradient-to-r from-emerald-400 to-teal-300"
            />
            <MacroBar
              label="Carbs"
              current={current.consumed.c}
              goal={goal.c}
              tolerance={goal.c * 0.1}
              barClass="bg-gradient-to-r from-sky-400 to-cyan-300"
            />
            <MacroBar
              label="Fats"
              current={current.consumed.f}
              goal={goal.f}
              tolerance={8}
              barClass="bg-gradient-to-r from-amber-400 to-yellow-300"
            />
          </div>
        </div>
      </div>

      {/* DAYS + CHECK-IN TOGGLE */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS.map((day) => {
            const st = getDayStats(day);
            const active = day === selectedDay;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`rounded-2xl border px-2.5 py-2 text-center transition cursor-pointer ${
                  active
                    ? "border-emerald-400 bg-emerald-500/20 text-white shadow-[0_0_20px_-8px_rgba(52,211,153,0.7)]"
                    : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25"
                }`}
              >
                <div className="text-[10px] font-bold uppercase">D{day}</div>
                <div className="text-xs font-semibold tabular-nums text-emerald-300">
                  {st.zoneScore}%
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowCheckIn((v) => !v)}
            className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-zinc-100 transition hover:border-emerald-400/50 cursor-pointer"
          >
            {showCheckIn ? "Hide Scale & Waist" : "Scale & Waist"}
          </button>
          <button
            type="button"
            onClick={() => setWholeDay(true)}
            className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer"
          >
            Mark Full Day ✓
          </button>
          <button
            type="button"
            onClick={() => setWholeDay(false)}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-zinc-400 transition hover:text-rose-300 cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>

      {/* COLLAPSIBLE SCALE + WAIST LINK */}
      {showCheckIn && (
        <div className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-zinc-400">
            <span>Morning Weight (kg) — Day {selectedDay}</span>
            <input
              type="number"
              step="0.1"
              placeholder="e.g. 84.6"
              value={activeCheckIn.weightKg ?? ""}
              onChange={(e) =>
                setCheckIns((prev) => ({
                  ...prev,
                  [selectedDay]: { ...prev[selectedDay], weightKg: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
            />
          </label>
          <label className="space-y-1 text-xs text-zinc-400">
            <span>Waist / Navel Tape (in) — Day {selectedDay}</span>
            <input
              type="number"
              step="0.1"
              placeholder="e.g. 39.5"
              value={activeCheckIn.waistIn ?? ""}
              onChange={(e) =>
                setCheckIns((prev) => ({
                  ...prev,
                  [selectedDay]: { ...prev[selectedDay], waistIn: e.target.value },
                }))
              }
              className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400"
            />
          </label>
        </div>
      )}

      {/* MEAL CHECKLIST WITH FAST SWAPS */}
      <div className="space-y-3.5">
        {/* SWAP_100_KCAL_LIMITER_BANNER */}
      <div className="mb-3 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2.5 text-xs text-zinc-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Planned total after swaps: 
            <strong className="tabular-nums text-white">
              {Math.round(plannedDayStats.kcal).toLocaleString()} kcal
            </strong> 
            <span className="tabular-nums text-zinc-400">
              ({plannedDayStats.deltaKcal >= 0 ? "+" : ""}{plannedDayStats.deltaKcal} vs {plannedDayStats.targetKcal.toLocaleString()} target)
            </span>
          </span>
          {plannedDayStats.hasAnySwap && (
            <button
              type="button"
              onClick={() => setSwaps({})}
              className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-200 hover:bg-zinc-700"
            >
              Revert swaps
            </button>
          )}
        </div>
        {plannedDayStats.exceedsLimiter && (
          <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-amber-200">
            <strong>Over +100 kcal limiter:</strong> Your swaps put today at 
            <span className="tabular-nums">{Math.round(plannedDayStats.kcal).toLocaleString()} kcal</span> 
            (+{plannedDayStats.deltaKcal} kcal over target). Consider reverting a swap or choosing an egg-white blend to stay on track.
          </div>
        )}
      </div>
      {resolvedMeals.map((meal) => {
          const dayMap = weekLog[selectedDay] || {};
          const doneCount = meal.resolved.filter((it) => dayMap[it.id]).length;
          return (
            <div
              key={meal.id}
              className="rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white sm:text-base">
                    {meal.title}
                  </h3>
                  {"subtitle" in meal && meal.subtitle && (
                    <p className="text-xs text-zinc-400">{meal.subtitle}</p>
                  )}
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-emerald-300">
                  {doneCount}/{meal.resolved.length} ticked
                </span>
              </div>

              <div className="space-y-2">
                {meal.resolved.map((it) => {
                  const checked = !!dayMap[it.id];
                  return (
                    <div
                      key={it.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                        checked
                          ? "border-emerald-400/35 bg-emerald-500/10"
                          : "border-white/[0.06] bg-black/25 hover:border-white/20"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleItem(it.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                      >
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs font-bold ${
                            checked
                              ? "border-emerald-400 bg-emerald-400 text-black"
                              : "border-zinc-600 text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                        <span
                          className={`truncate text-sm ${
                            checked
                              ? "text-emerald-200/80 line-through"
                              : "text-zinc-100"
                          }`}
                        >
                          {formatFoodAmount(it.foodId, it.displayName, it.grams)}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="hidden text-[11px] tabular-nums text-zinc-400 sm:inline">
                          {Math.round(it.macros.p)}P · {Math.round(it.macros.c)}C ·{" "}
                          {Math.round(it.macros.f)}F
                        </span>
                        {it.canSwap && (
                          <button
                            type="button"
                            onClick={() =>
                              cycleSwap(it.id, it.baseFoodId, it.foodId)
                            }
                            className="rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 transition hover:border-emerald-400/50 cursor-pointer"
                          >
                            Swap
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
