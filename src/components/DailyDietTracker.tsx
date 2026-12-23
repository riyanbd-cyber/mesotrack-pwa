"use client";

import { useEffect, useMemo, useState } from "react";
import { BD_FOOD_DB, calcMacros, type BdFoodItem } from "@/data/bdFoods";

type TrackerItem = {
  id: string;
  foodId: string;
  grams: number;
};

type TrackerMeal = {
  id: string;
  title: string;
  subtitle: string;
  items: TrackerItem[];
};

const STARTER_MEALS: TrackerMeal[] = [
  {
    id: "m1",
    title: "Meal 1 — Breakfast",
    subtitle: "Everyday Bangladesh morning base with eggs, oats, banana & unsalted almonds",
    items: [
      { id: "m1-1", foodId: "whole-egg", grams: 150 },
      { id: "m1-2", foodId: "oats", grams: 60 },
      { id: "m1-3", foodId: "banana", grams: 115 },
      { id: "m1-4", foodId: "almonds", grams: 15 },
    ],
  },
  {
    id: "m2",
    title: "Meal 2 — Lunch",
    subtitle: "Core midday plate — chicken breast, rui, tilapia, or lean beef + rice & veg",
    items: [
      { id: "m2-1", foodId: "chicken-breast", grams: 180 },
      { id: "m2-2", foodId: "white-rice", grams: 220 },
      { id: "m2-3", foodId: "lau", grams: 150 },
      { id: "m2-4", foodId: "cooking-oil", grams: 5 },
    ],
  },
  {
    id: "m3",
    title: "Meal 3 — Afternoon / Pre-Workout",
    subtitle: "Light carb, fruit & nut top-up",
    items: [
      { id: "m3-1", foodId: "brown-bread", grams: 60 },
      { id: "m3-2", foodId: "guava", grams: 150 },
      { id: "m3-3", foodId: "peanuts", grams: 15 },
    ],
  },
  {
    id: "m4",
    title: "Meal 4 — Dinner",
    subtitle: "Evening recovery — rui/tilapia fish, beef, or chicken + rice & salad",
    items: [
      { id: "m4-1", foodId: "rui-fish", grams: 180 },
      { id: "m4-2", foodId: "white-rice", grams: 200 },
      { id: "m4-3", foodId: "cucumber", grams: 100 },
      { id: "m4-4", foodId: "mustard-oil", grams: 5 },
    ],
  },
];

const DAYS = [1, 2, 3, 4, 5, 6, 7];
type WeekLog = Record<number, Record<string, boolean>>;

const FOOD_MAP = new Map<string, BdFoodItem>(BD_FOOD_DB.map((f) => [f.id, f]));

export function DailyDietTracker({ week = 1, targetMacros }: { week?: number; targetMacros?: { kcal: number; p: number; c: number; f: number } }) {
  const storageKey = `mesotrack_diet_log_week_${week}`;
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [weekLog, setWeekLog] = useState<WeekLog>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      setWeekLog(raw ? (JSON.parse(raw) as WeekLog) : {});
    } catch {
      setWeekLog({});
    }
    setHydrated(true);
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(weekLog));
    } catch {}
  }, [weekLog, storageKey, hydrated]);

  const resolvedMeals = useMemo(
    () =>
      STARTER_MEALS.map((meal) => ({
        ...meal,
        resolved: meal.items.map((it) => {
          const food = FOOD_MAP.get(it.foodId) ?? BD_FOOD_DB[0];
          return { ...it, food, macros: calcMacros(food, it.grams) };
        }),
      })),
    []
  );

  const allItems = useMemo(() => resolvedMeals.flatMap((m) => m.resolved), [resolvedMeals]);

  const targets = useMemo(
    () =>
      allItems.reduce(
        (acc, it) => ({
          kcal: acc.kcal + it.macros.kcal,
          p: acc.p + it.macros.p,
          c: acc.c + it.macros.c,
          f: acc.f + it.macros.f,
        }),
        { kcal: 0, p: 0, c: 0, f: 0 }
      ),
    [allItems]
  );

  function getDayStats(day: number) {
    const map = weekLog[day] || {};
    const consumed = { kcal: 0, p: 0, c: 0, f: 0 };
    let checkedCount = 0;
    for (const it of allItems) {
      if (map[it.id]) {
        checkedCount += 1;
        consumed.kcal += it.macros.kcal;
        consumed.p += it.macros.p;
        consumed.c += it.macros.c;
        consumed.f += it.macros.f;
      }
    }
    const adherencePct = allItems.length ? Math.round((checkedCount / allItems.length) * 100) : 0;
    return { consumed, adherencePct };
  }

  
  
  const [step4Goal, setStep4Goal] = useState<{ kcal: number; p: number; c: number; f: number } | null>(null);
  useEffect(() => {
    if (targetMacros) return;
    const text = document.body?.innerText || "";
    const m = text.match(/Target:\s*(\d+)\s*kcal\s*·\s*(\d+)g\s*P\s*·\s*(\d+)g\s*C\s*·\s*(\d+)g\s*F/i);
    if (m) {
      setStep4Goal({ kcal: +m[1], p: +m[2], c: +m[3], f: +m[4] });
    }
  }, [targetMacros, week]);

  const goal = targetMacros ?? step4Goal ?? targets;
  const mealsSum = targets;

  const currentStats = getDayStats(selectedDay);
  const proteinGap = Math.max(0, goal.p - currentStats.consumed.p);
  const kcalGap = Math.max(0, goal.kcal - currentStats.consumed.kcal);
  const weeklyAdherencePct = Math.round(
    DAYS.reduce((sum, d) => sum + getDayStats(d).adherencePct, 0) / DAYS.length
  );

  function toggleItem(itemId: string) {
    setWeekLog((prev) => ({
      ...prev,
      [selectedDay]: {
        ...(prev[selectedDay] || {}),
        [itemId]: !prev[selectedDay]?.[itemId],
      },
    }));
  }

  function copyYesterdayTicks() {
    if (selectedDay <= 1) return;
    const prevMap = weekLog[selectedDay - 1] || {};
    setWeekLog((prev) => ({ ...prev, [selectedDay]: { ...prevMap } }));
  }

  function setWholeDay(done: boolean) {
    const nextDay: Record<string, boolean> = {};
    if (done) {
      for (const it of allItems) nextDay[it.id] = true;
    }
    setWeekLog((prev) => ({ ...prev, [selectedDay]: nextDay }));
  }

  const dayChecked = weekLog[selectedDay] || {};

  return (
    <section className="mt-8 rounded-2xl border border-emerald-400/20 bg-gradient-to-b from-[#0b1514] to-[#080d11] p-5 shadow-[0_20px_50px_-24px_rgba(16,185,129,0.22)]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-300/80">
            Bangladesh Starter Plan · Week {week}
          </p>
          <h3 className="mt-1 text-xl font-bold text-white">Daily Diet Accountability</h3>
          <p className="text-xs text-slate-400">
            Tick what you ate today. Weekly adherence:{" "}
            <strong className="text-emerald-300">{weeklyAdherencePct}%</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-2 text-right">
            <div className="text-[10px] uppercase tracking-wider text-cyan-200/80">
              "Goal Macros"
            </div>
            <div className="text-sm font-bold text-cyan-200">
              {goal.p}P · {goal.c}C · {goal.f}F
            </div>
          </div>
          <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-right">
            <div className="text-[10px] uppercase tracking-wider text-emerald-200/75">Adherence %</div>
            <div className="text-lg font-bold text-emerald-300">{currentStats.adherencePct}%</div>
          </div>
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2 text-right">
            <div className="text-[10px] uppercase tracking-wider text-amber-200/80">Protein Gap</div>
            <div className="text-lg font-bold text-amber-200">
              {proteinGap === 0 ? "On target" : `Down ${proteinGap}g P`}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-2">
        {DAYS.map((day) => {
          const stats = getDayStats(day);
          const active = day === selectedDay;
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`rounded-xl border px-2 py-2.5 text-center transition-all cursor-pointer ${
                active
                  ? "border-emerald-400 bg-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.18)]"
                  : "border-white/10 bg-white/[0.03] hover:border-emerald-400/40"
              }`}
            >
              <div className={`text-[11px] font-semibold ${active ? "text-emerald-200" : "text-slate-300"}`}>
                Day {day}
              </div>
              <div className="mt-1 text-xs font-bold text-white">{stats.adherencePct}%</div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-200 ${
                    stats.adherencePct === 100
                      ? "bg-emerald-400"
                      : stats.adherencePct > 0
                        ? "bg-amber-400"
                        : "bg-transparent"
                  }`}
                  style={{ width: `${stats.adherencePct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-slate-300">
          Day {selectedDay}: <strong className="text-emerald-300">{currentStats.consumed.kcal}</strong> /{" "}
          {goal.kcal} kcal ·{" "}
          <span className="text-cyan-200/90">
            {currentStats.consumed.p}/{goal.p}g P · {currentStats.consumed.c}/{goal.c}g C · {currentStats.consumed.f}/{goal.f}g F
          </span>
          {kcalGap > 0 && <span className="ml-2 text-amber-300/90">({kcalGap} kcal remaining)</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {selectedDay > 1 && (
            <button
              type="button"
              onClick={copyYesterdayTicks}
              className="rounded-lg border border-emerald-400/30 bg-white/5 px-3 py-1.5 font-medium text-emerald-200 transition hover:bg-emerald-500/15 cursor-pointer"
            >
              Copy Day {selectedDay - 1}&apos;s Ticks
            </button>
          )}
          <button
            type="button"
            onClick={() => setWholeDay(true)}
            className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer"
          >
            Mark Full Day ✓
          </button>
          <button
            type="button"
            onClick={() => setWholeDay(false)}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-medium text-slate-300 transition hover:bg-white/10 cursor-pointer"
          >
            Clear Day
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {resolvedMeals.map((meal) => {
          const ticked = meal.resolved.filter((i) => dayChecked[i.id]).length;
          return (
            <div key={meal.id} className="rounded-xl border border-white/10 bg-[#0d1418] p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-white">{meal.title}</h4>
                  <p className="text-[11px] text-emerald-300/75">{meal.subtitle}</p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                  {ticked}/{meal.resolved.length} items ticked
                </span>
              </div>
              <div className="space-y-2">
                {meal.resolved.map((item) => {
                  const checked = Boolean(dayChecked[item.id]);
                  return (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 transition ${
                        checked
                          ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-100"
                          : "border-white/10 bg-white/[0.02] text-slate-200 hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(item.id)}
                          className="h-4 w-4 accent-emerald-400 cursor-pointer"
                        />
                        <span className={`text-sm ${checked ? "line-through opacity-75" : ""}`}>
                          {item.grams}g {item.food.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {item.food.category} · {item.macros.p}P {item.macros.c}C {item.macros.f}F
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

