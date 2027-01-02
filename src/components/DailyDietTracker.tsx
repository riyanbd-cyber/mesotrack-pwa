"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import FoodLog, { howMuch } from "@/components/FoodLog";
import FoodPicker, { targetNote } from "@/components/FoodPicker";
import FoodAsked from "@/components/FoodAsked";
import PlateSheet from "@/components/PlateSheet";
import { QUICK, SECONDARY } from "@/components/ui";
import { asEaten, dayBefore, dayOf, dayView, foodLabel } from "@/lib/dietDay";
import { addUp, type DietPlanSnapshot, type Fix, type PlanFood, type PlanItem } from "@/lib/dietPlanEngine";
import { fitRest, mealNow } from "@/lib/fitDay";
import { EXTRA, sendFoodRequest } from "@/lib/foodRequests";
import type { AskCoach } from "@/lib/useFoodRequests";
import { USUAL_KEY, dayFits, getDietValue, setDietValue, type DietDay, type DietSnapshot, type ExtraFood, type Swap, type Swaps } from "@/lib/dietStore";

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
const hourNow = () => {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
};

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
  weeks,
  plan,
  locked,
  coached,
  ask,
  waterL,
  data,
}: {
  week: number;
  weeks: number[];
  plan: DietPlanSnapshot;
  /** The coach decides the foods, so there's nothing to swap. */
  locked: boolean;
  /** With a coach, nothing in the plan changes by itself: what was eaten goes under Other food. */
  coached: boolean;
  /** Sends food outside the plan to the coach. Empty when that can't be done now. */
  ask: AskCoach | null;
  waterL: string;
  data: DietSnapshot["data"];
}) {
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDay() + 1);
  const [adding, setAdding] = useState(false);
  /** The plate being added or changed, and the meal it's for. */
  const [plate, setPlate] = useState<{ meal: string; saved?: ExtraFood[] } | null>(null);
  const [full, setFull] = useState(false);
  const [swapping, setSwapping] = useState<string | null>(null);
  const weekSwaps = getDietValue(data, `swaps:${week}`) ?? {};
  const today = dayOf(data, week, selectedDay);
  const updateDay = (patch: DietDay) => setDietValue(`day:${week}:${selectedDay}`, { ...today, ...patch });
  const isToday = selectedDay === new Date().getDay() + 1;
  const asking = isToday ? ask : null;
  const requests = (ask?.requests ?? []).filter((r) => r.week === week && r.day === selectedDay);

  /** Saves what was eaten outside the plan, and fits the rest of today to it. False when the day is full. */
  function eat(patch: Pick<DietDay, "plates" | "extra" | "eaten" | "ate" | "keep">): boolean {
    const next: DietDay = { ...today, ...patch };
    if (!coached && !locked && isToday && !next.keep) {
      next.fit = fitRest(plan, next, weekSwaps, hourNow());
    }
    // Taking food away always works.
    const fits = dayFits(next) || JSON.stringify(next).length < JSON.stringify(today).length;
    setFull(!fits);
    if (fits) setDietValue(`day:${week}:${selectedDay}`, next);
    return fits;
  }

  function savePlate(place: string, foods: ExtraFood[], replace = false): string | undefined {
    const meal = plan.meals.find((m) => m.id === place);
    let ok: boolean;
    if (!meal) {
      ok = eat({ extra: [...(today.extra ?? []), ...foods] });
    } else {
      // The plate takes the meal's place, so its ticks go.
      const eaten = { ...today.eaten };
      const ate = { ...today.ate };
      for (const { id } of meal.items) {
        delete eaten[id];
        delete ate[id];
      }
      ok = eat({ eaten, ate, plates: { ...today.plates, [place]: replace ? foods : [...(today.plates?.[place] ?? []), ...foods] } });
    }
    if (!ok) return "This day is full. Remove some food first.";
    setPlate(null);
  }
  function dropPlate(id: string) {
    const plates = { ...today.plates };
    delete plates[id];
    eat({ plates });
  }

  const before = dayBefore(data, weeks, week, selectedDay);
  const sameAs = `Same as ${isToday ? "yesterday" : DAYS[(selectedDay + 5) % 7].label}`;
  /** What was eaten for these planned foods the day before. */
  const eatenBefore = (items: { id: string }[]) =>
    Object.fromEntries(items.flatMap(({ id }) => (before?.eaten?.[id] && before.ate?.[id] ? [[id, before.ate[id]]] : [])));

  const view = dayView(plan, today, weekSwaps, locked);
  const { meals, eaten } = view;
  const allItems = meals.flatMap((m) => m.items);
  const goal = plan.targets;
  const extra = today.extra ?? [];
  const allDone = allItems.every((it) => it.eaten);
  const hasSwaps = !locked && allItems.some((it) => !it.eaten && it.swapped);
  const note = targetNote(view.total, goal);
  const fitted = meals.flatMap((m) => m.items.filter((it) => it.wasGrams).map((it) => ({ meal: m.title.split(" / ")[0], it })));
  const offPlan = extra.length > 0 || meals.some((m) => m.plate);
  const over = Math.round(view.total.kcal + addUp([...extra, ...view.before.map((b) => b.food)]).kcal - goal.kcal);
  const smaller = fitted.reduce((sum, { it }) => sum + it.food.grams - (it.wasGrams ?? 0), 0) < 0;
  /** Whether the meals still to come would change, if they were fitted now. */
  const couldFit = !coached && !locked && isToday && offPlan && !fitted.length && Object.keys(fitRest(plan, { ...today, fit: undefined }, weekSwaps, hourNow())).length > 0;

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
        ...meals.flatMap((m) => (m.plate ?? []).map((food, i) => fixed(`eaten-plate-${m.id}-${i}`, food))),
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
    // A portion picked by hand counts, not the one worked out before.
    const notChanged = Object.fromEntries(Object.entries(today.fit ?? {}).filter(([key]) => !changes[key]));
    if (scope === "day") {
      updateDay({ swaps: { ...today.swaps, ...changes }, fit: notChanged });
    } else {
      // A swap for this day only would hide the new one.
      const daySwaps = Object.fromEntries(Object.entries(today.swaps ?? {}).filter(([key]) => !changes[key]));
      setDietValue(`swaps:${week}`, { ...weekSwaps, ...changes });
      updateDay({ swaps: daySwaps, fit: notChanged });
    }
    setSwapping(null);
  }
  const undoSwaps = () => {
    setDietValue(`swaps:${week}`, {});
    updateDay({ swaps: {} });
  };
  function dropBefore(id: string) {
    const [, meal, at] = id.match(/^plate:(.+):(\d+)$/) ?? [];
    if (!meal) return setEaten({ [id]: null });
    const left = (today.plates?.[meal] ?? []).filter((_, i) => i !== Number(at));
    if (left.length) eat({ plates: { ...today.plates, [meal]: left } });
    else dropPlate(meal);
  }
  const chosen = allItems.find((it) => it.id === swapping);

  /** Foods added on any day, newest week first, to add again in one tap. */
  const recent = useMemo(() => {
    const seen = new Map<string, ExtraFood>();
    for (const key of Object.keys(data).filter((k) => k.startsWith("day:")).sort().reverse()) {
      const day = data[key] as DietDay | null;
      for (const food of [...(day?.extra ?? []), ...Object.values(day?.plates ?? {}).flat()]) if (!seen.has(food.name)) seen.set(food.name, food);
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
          const log = dayOf(data, week, day);
          const planned = plan.meals.flatMap((m) => m.items.map((it) => ({ id: it.id, plate: log.plates?.[m.id] })));
          const done = planned.filter((it) => it.plate || log.eaten?.[it.id]).length;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setSelectedDay(day);
                setAdding(false);
              }}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl px-1.5 py-2.5 text-xs font-medium transition ${
                active ? "bg-panel text-fg" : "text-muted hover:text-fg"
              }`}
            >
              {label}
              <Bar label={`${label} meals eaten`} value={done} goal={planned.length} />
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
        <button
          type="button"
          onClick={() => {
            const at = (coached || locked) && !asking ? undefined : plan.meals[mealNow(plan.meals, hourNow())];
            setPlate({ meal: at?.id ?? EXTRA });
          }}
          className={`${SECONDARY} mt-5 w-full`}
        >
          {asking ? "+ Food outside my plan" : "+ Add what I ate"}
        </button>
      </section>

      {ask && requests.map((r) => (
        <FoodAsked key={r.id} request={r} coach={ask.name} onChanged={ask.reload} day={today} onDay={(next) => setDietValue(`day:${week}:${selectedDay}`, next)} />
      ))}

      {(fitted.length > 0 || couldFit || (!coached && !locked && offPlan && isToday && over > 100)) && (
        <section aria-label="The rest of today" role="status" className="rounded-2xl bg-panel p-5 text-sm">
          {fitted.length > 0 && (
            <>
              <p className="font-semibold">{coached ? `${ask?.name ?? "Your coach"} changed the rest of today` : smaller ? "The rest of today is smaller" : "The rest of today is bigger"}</p>
              {!coached && <p className="mt-1 text-muted">We fitted it to what you ate.{smaller && " Your protein stays."}</p>}
              <ul className="mt-3 flex flex-col gap-1.5">
                {fitted.map(({ meal, it }) => (
                  <li key={it.id} className="flex justify-between gap-4">
                    <span className="min-w-0"><span className="text-muted">{meal}:</span> {it.food.name}</span>
                    <span className="shrink-0 tabular-nums-ui"><span className="text-muted">{it.wasGrams}g →</span> <span className="font-semibold">{it.food.grams}g</span></span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {over > 100 && !coached && (
            <p className={fitted.length > 0 ? "mt-3 text-muted" : "text-muted"}>
              Today {fitted.length > 0 ? "is still" : "is"} about {(Math.round(over / 10) * 10).toLocaleString()} kcal over your target. That&apos;s OK. Tomorrow is your normal plan again.
            </p>
          )}
          {fitted.length > 0 && !coached && (
            <button type="button" onClick={() => updateDay({ fit: {}, keep: true })} className="mt-3 min-h-11 cursor-pointer font-medium text-accent">
              Undo, keep my normal meals
            </button>
          )}
          {couldFit && (
            <button type="button" onClick={() => eat({ keep: false })} className={`min-h-11 cursor-pointer font-medium text-accent ${over > 100 ? "mt-3" : ""}`}>
              Fit the rest of today to what I ate
            </button>
          )}
        </section>
      )}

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

      {meals.map((meal) => {
        const again = meal.items.some((it) => it.eaten) ? {} : eatenBefore(meal.items);
        const plateBefore = !coached && !locked && !meal.items.some((it) => it.eaten) ? before?.plates?.[meal.id] : undefined;
        if (meal.plate) {
          return (
            <section key={meal.id} aria-label={meal.title}>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className="text-base font-semibold">{meal.title}</h2>
                <span className="text-xs text-muted tabular-nums-ui">{Math.round(addUp(meal.plate).kcal).toLocaleString()} kcal</span>
              </div>
              <div className="rounded-2xl bg-panel px-4 py-3">
                <p className="text-xs font-medium text-accent">{coached && requests.some((r) => r.meal === meal.id && r.status === "yes" && !r.ate) ? `✓ ${ask?.name} said yes` : "✓ What you ate"}</p>
                <ul className="mt-1">
                  {meal.plate.map((food, i) => (
                    <li key={i} className="py-2 text-sm">
                      {food.name}
                      <span className="mt-0.5 block text-xs text-muted tabular-nums-ui">
                        {howMuch(food) && `${howMuch(food)} · `}{food.oil ? `${food.oil} ml oil · ` : ""}{food.kcal} kcal · {Math.round(food.p)}P · {Math.round(food.c)}C · {Math.round(food.f)}F
                      </span>
                    </li>
                  ))}
                </ul>
                {!coached && <div className="flex gap-5 text-sm font-medium">
                  <button type="button" aria-label={`Change ${meal.title}`} onClick={() => setPlate({ meal: meal.id, saved: meal.plate })} className="min-h-11 cursor-pointer text-accent">Change</button>
                  <button type="button" aria-label={`Remove this and use the planned ${meal.title}`} onClick={() => dropPlate(meal.id)} className="min-h-11 cursor-pointer text-muted hover:text-fg">Use the plan again</button>
                </div>}
              </div>
            </section>
          );
        }
        return (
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
                        checked ? "border-accent bg-accent text-ink" : "border-fg/40 text-transparent"
                      }`}
                    >
                      ✓
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-sm ${checked ? "text-muted line-through" : "text-fg"}`}>
                        {it.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted tabular-nums-ui">
                        {it.wasGrams && <span className="text-accent">was {it.wasGrams}g · </span>}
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
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            {(plateBefore || Object.keys(again).length > 0) && (
              <button type="button" aria-label={`${meal.title}: ${sameAs.toLowerCase()}`} onClick={() => (plateBefore ? savePlate(meal.id, plateBefore) : setEaten(again))} className={`${QUICK} mt-1`}>
                ✓ {sameAs}
              </button>
            )}
            {((!coached && !locked) || asking) && !meal.items.every((it) => it.eaten) && (
              <button type="button" aria-label={`${meal.title}: ${asking ? "ask for" : "I ate"} something else`} onClick={() => setPlate({ meal: meal.id })} className="min-h-11 cursor-pointer px-1 text-sm font-medium text-muted hover:text-fg">
                {asking ? "Ask for something else" : "I ate something else"}
              </button>
            )}
          </div>
        </section>
        );
      })}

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
                <button type="button" aria-label={`Remove ${food.name}`} onClick={() => dropBefore(id)} className="h-10 w-10 shrink-0 cursor-pointer text-lg text-muted hover:text-rose-300">×</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {asking ? extra.length > 0 && (
        <section>
          <h2 className="mb-2 px-1 text-base font-semibold">Extra food</h2>
          <ul className="divide-y divide-line rounded-2xl bg-panel">
            {extra.map((food, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-3 pl-4 pr-2 text-sm">
                <span className="min-w-0">
                  {food.name}
                  <span className="block text-xs text-muted tabular-nums-ui">{howMuch(food) && `${howMuch(food)} · `}{food.kcal} kcal</span>
                </span>
                <button type="button" aria-label={`Remove ${food.name}`} onClick={() => eat({ extra: extra.filter((_, at) => at !== i) })} className="h-10 w-10 shrink-0 cursor-pointer text-lg text-muted hover:text-rose-300">×</button>
              </li>
            ))}
          </ul>
        </section>
      ) : <FoodLog
        key={`${week}:${selectedDay}`}
        open={adding}
        setOpen={setAdding}
        foods={extra}
        recent={recent}
        before={before?.extra ?? []}
        sameAs={sameAs}
        usual={getDietValue(data, USUAL_KEY)?.usual ?? []}
        onUsual={(usual) => setDietValue(USUAL_KEY, { usual })}
        planned={allItems.filter((it) => !it.eaten).map((it) => ({ id: it.id, label: it.label }))}
        onChange={(next) => eat({ extra: next })}
        onInstead={(id, food) => setEaten({ [id]: food })}
      />}

      {full && <p role="alert" className="text-sm text-rose-300">This day is full. Remove some food first.</p>}

      {plate && (
        <PlateSheet
          meals={(coached || locked) && !asking ? [] : plan.meals.map((m) => ({ id: m.id, title: m.title, hasPlate: Boolean(today.plates?.[m.id]) }))}
          startAt={plate.meal}
          saved={plate.saved}
          coach={asking?.name}
          onAsk={async ({ place, foods, ate, note: text, photo }) => {
            if (!asking) return "Please try again.";
            try {
              await sendFoodRequest({ linkId: asking.linkId, week, day: selectedDay, meal: place, title: plan.meals.find((m) => m.id === place)?.title.split(" / ")[0] ?? "Extra", foods, ate, note: text, photo });
            } catch (e) {
              return e instanceof Error ? e.message : "That didn't work. Try again.";
            }
            setPlate(null);
            await asking.reload();
          }}
          usual={getDietValue(data, USUAL_KEY)?.usual ?? []}
          onSave={(place, foods) => savePlate(place, foods, Boolean(plate.saved))}
          onClose={() => setPlate(null)}
        />
      )}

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

      {allItems.length > 0 && <button
        type="button"
        onClick={() => setWholeDay(!allDone)}
        className={`cursor-pointer rounded-xl px-5 py-3.5 text-sm font-semibold transition ${
          allDone ? "bg-panel text-muted hover:text-fg" : "bg-accent text-ink hover:brightness-110"
        }`}
      >
        {allDone ? "Untick all meals" : "Mark all meals eaten"}
      </button>}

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
