"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import FoodLog from "@/components/FoodLog";
import FoodPicker, { targetNote } from "@/components/FoodPicker";
import { asEaten, dayOf, dayView, foodLabel } from "@/lib/dietDay";
import { addUp, type DietPlanSnapshot, type Fix, type PlanFood, type PlanItem } from "@/lib/dietPlanEngine";
import { getDietValue, setDietValue, type DietDay, type DietSnapshot, type ExtraFood, type Swap, type Swaps } from "@/lib/dietStore";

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

export function DailyDietTracker({
  week,
  plan,
  locked,
  waterL,
  data,
}: {
  week: number;
  plan: DietPlanSnapshot;
  /** The coach decides the foods, so there's nothing to swap. */
  locked: boolean;
  waterL: string;
  data: DietSnapshot["data"];
}) {
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDay() + 1);
  const [swapping, setSwapping] = useState<string | null>(null);
  const weekSwaps = getDietValue(data, `swaps:${week}`) ?? {};
  const today = dayOf(data, week, selectedDay);
  const updateDay = (patch: DietDay) => setDietValue(`day:${week}:${selectedDay}`, { ...today, ...patch });

  const view = dayView(plan, today, weekSwaps, locked);
  const { meals, eaten } = view;
  const allItems = meals.flatMap((m) => m.items);
  const goal = plan.targets;
  const extra = today.extra ?? [];
  const allDone = allItems.every((it) => it.eaten);
  const hasSwaps = !locked && allItems.some((it) => !it.eaten && it.food !== it.planned);
  const note = targetNote(view.total, goal);

  /** Ticks or unticks foods. What they were is saved too, so this day stays the same if the plan changes. */
  function setEaten(foods: Record<string, ExtraFood | null>) {
    const next = { eaten: { ...today.eaten }, ate: { ...today.ate } };
    for (const [id, food] of Object.entries(foods)) {
      delete next.eaten[id];
      delete next.ate[id];
      if (food) {
        next.eaten[id] = true;
        next.ate[id] = food;
      }
    }
    updateDay(next);
  }

  /** Everything in the day except one food, for working out what a swap does. */
  function restOfDay(id: string): { day: PlanItem[]; eaten: PlanItem[] } {
    const fixed = (key: string, food: ExtraFood): PlanItem => ({ id: key, name: food.name, grams: 100, per: [food.kcal, food.p, food.c, food.f] });
    return {
      day: allItems.filter((it) => it.id !== id && !it.eaten).map((it) => ({ ...it.food, id: it.id })),
      eaten: [
        ...allItems.filter((it) => it.id !== id && it.eaten).map((it) => fixed(`eaten-${it.id}`, { name: it.label, ...it.macros })),
        ...view.before.map((b) => fixed(`eaten-${b.id}`, b.food)),
        ...extra.map((food, i) => fixed(`eaten-extra-${i}`, food)),
      ],
    };
  }

  function swap(id: string, food: PlanFood, fix: Fix | null, scope: "day" | "week") {
    const changes: Swaps = {};
    const put = (itemId: string, next: PlanFood) => {
      const item = allItems.find((it) => it.id === itemId);
      if (!item) return;
      const { name, grams, per } = next;
      changes[itemId] = { name, grams, per, was: item.planned.name, wasGrams: item.planned.grams } satisfies Swap;
    };
    put(id, food);
    const fixed = fix && allItems.find((it) => it.id === fix.id);
    if (fix && fixed) put(fix.id, { ...fixed.food, grams: fix.to });
    if (scope === "day") {
      updateDay({ swaps: { ...today.swaps, ...changes } });
    } else {
      // A swap for this day only would hide the new one.
      const daySwaps = Object.fromEntries(Object.entries(today.swaps ?? {}).filter(([key]) => !changes[key]));
      setDietValue(`swaps:${week}`, { ...weekSwaps, ...changes });
      updateDay({ swaps: daySwaps });
    }
    setSwapping(null);
  }
  const undoSwaps = () => {
    setDietValue(`swaps:${week}`, {});
    updateDay({ swaps: {} });
  };
  const chosen = allItems.find((it) => it.id === swapping);

  /** Foods added on any day, newest week first, to add again in one tap. */
  const recent = useMemo(() => {
    const seen = new Map<string, ExtraFood>();
    for (const key of Object.keys(data).filter((k) => k.startsWith("day:")).sort().reverse()) {
      for (const food of (data[key] as DietDay | null)?.extra ?? []) if (!seen.has(food.name)) seen.set(food.name, food);
    }
    return [...seen.values()].slice(0, 5);
  }, [data]);

  const setWholeDay = (done: boolean) =>
    setEaten(Object.fromEntries(allItems.filter((it) => it.eaten !== done).map((it) => [it.id, done ? asEaten(it.food) : null])));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-7 gap-1">
        {DAYS.map(({ day, label }) => {
          const active = day === selectedDay;
          const log = dayOf(data, week, day).eaten ?? {};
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
        <div className="flex items-start justify-between gap-4 text-sm text-muted">
          <p role="status">
            With your swaps, the day&apos;s meals are{" "}
            <span className="font-semibold text-fg tabular-nums-ui">{Math.round(view.total.kcal).toLocaleString()} kcal</span>.{" "}
            <span className={note.ok ? "text-accent" : "text-amber-300"}>{note.text}.</span>
          </p>
          <button type="button" onClick={undoSwaps} className="shrink-0 cursor-pointer font-medium text-fg">
            Undo swaps
          </button>
        </div>
      )}

      {meals.map((meal) => (
        <section key={meal.id}>
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h2 className="text-base font-semibold">{meal.title}</h2>
            <span className="text-xs text-muted tabular-nums-ui">
              {Math.round(addUp(meal.items.map((it) => it.macros)).kcal)} kcal
            </span>
          </div>
          <ul className="divide-y divide-line rounded-2xl bg-panel">
            {meal.items.map((it) => {
              const checked = it.eaten;
              return (
                <li key={it.id} className="flex items-center gap-3 pr-4">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => setEaten({ [it.id]: checked ? null : asEaten(it.food) })}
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
                        {it.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted tabular-nums-ui">
                        {Math.round(it.macros.kcal)} kcal
                        {it.kcalChange !== 0 && (
                          <span className={it.kcalChange > 0 ? "text-amber-300" : "text-accent"}>
                            {" "}({it.kcalChange > 0 ? "+" : "−"}{Math.abs(it.kcalChange)})
                          </span>
                        )}
                        {" · "}{Math.round(it.macros.p)}P · {Math.round(it.macros.c)}C · {Math.round(it.macros.f)}F
                      </span>
                    </span>
                  </button>
                  {!locked && !checked && (
                    <button
                      type="button"
                      aria-label={`Swap ${it.label}`}
                      onClick={() => setSwapping(it.id)}
                      className="shrink-0 cursor-pointer py-3 text-xs font-medium text-muted transition hover:text-fg"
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

      {view.before.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 text-base font-semibold">Eaten before your plan changed</h2>
          <ul className="divide-y divide-line rounded-2xl bg-panel">
            {view.before.map(({ id, food }) => (
              <li key={id} className="flex items-center justify-between gap-3 py-3 pl-4 pr-2 text-sm">
                <span className="min-w-0">
                  {foodLabel(food)}
                  <span className="block text-xs text-muted">{food.kcal} kcal</span>
                </span>
                <button type="button" aria-label={`Remove ${food.name}`} onClick={() => setEaten({ [id]: null })} className="h-10 w-10 shrink-0 cursor-pointer text-lg text-muted hover:text-rose-300">×</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FoodLog
        key={`${week}:${selectedDay}`}
        foods={extra}
        recent={recent}
        planned={allItems.filter((it) => !it.eaten).map((it) => ({ id: it.id, label: it.label }))}
        onChange={(next) => updateDay({ extra: next })}
        onInstead={(id, food) => setEaten({ [id]: food })}
      />

      {chosen && (
        <FoodPicker
          key={chosen.id}
          old={{ ...chosen.food, id: chosen.id }}
          {...restOfDay(chosen.id)}
          targets={goal}
          actions={[
            { label: "Just this day", run: (food, fix) => swap(chosen.id, food, fix, "day") },
            { label: "All week", run: (food, fix) => swap(chosen.id, food, fix, "week") },
          ]}
          onClose={() => setSwapping(null)}
        />
      )}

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
