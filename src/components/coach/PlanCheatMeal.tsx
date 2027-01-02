"use client";

import { useState } from "react";
import Portions, { portionFit, type Portion } from "@/components/coach/Portions";
import Sheet from "@/components/Sheet";
import { INPUT, PRIMARY } from "@/components/ui";
import { addDays, dayWords, planCheatMeal, todayHere, type CheatMeal } from "@/lib/cheatMeals";
import { dayView } from "@/lib/dietDay";
import type { DietPlanSnapshot } from "@/lib/dietPlanEngine";
import type { Swaps } from "@/lib/dietStore";
import { EXTRA } from "@/lib/foodRequests";

const DAYS_AHEAD = 14;
const CHIP = "min-h-11 shrink-0 cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition";
const chip = (on: boolean) => `${CHIP} ${on ? "bg-accent text-ink" : "bg-field text-fg hover:bg-fg/10"}`;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Gives a client a cheat meal, or changes one: the day, the meal and the other portions of that day. */
export default function PlanCheatMeal({ linkId, first, plan, locked, swaps, planned, now, onDone, onClose }: {
  linkId: string;
  first: string;
  plan: DietPlanSnapshot;
  locked: boolean;
  swaps: Swaps;
  /** Days that already have one. */
  planned: CheatMeal[];
  /** The one to change. */
  now?: CheatMeal;
  onDone: () => Promise<void>;
  onClose: () => void;
}) {
  const today = todayHere();
  const taken = new Set(planned.filter((m) => m.id !== now?.id).map((m) => m.on_date));
  const days = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)).filter((d) => !taken.has(d));
  if (now && !days.includes(now.on_date)) days.unshift(now.on_date);
  const meals = [...plan.meals.map((m) => ({ id: m.id, title: m.title.split(" / ")[0] })), { id: EXTRA, title: "Extra" }];

  const [date, setDate] = useState(now?.on_date ?? days[0]);
  const [meal, setMeal] = useState(now?.meal ?? plan.meals[plan.meals.length - 1]?.id ?? EXTRA);
  const [note, setNote] = useState(now?.note ?? "");
  const [changed, setChanged] = useState<Record<string, number>>(() => Object.fromEntries(Object.entries(now?.fit ?? {}).map(([id, f]) => [id, f.to])));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const others: (Portion & { kcal: number })[] = dayView(plan, {}, swaps, locked).meals.filter((m) => m.id !== meal).flatMap((m) =>
    m.items.map((it) => {
      const to = changed[it.id] ?? it.food.grams;
      return { id: it.id, meal: m.title.split(" / ")[0], name: it.food.name, from: it.food.grams, to, kcal: (it.food.per[0] * to) / 100 };
    }));
  const rest = Math.round(others.reduce((sum, it) => sum + it.kcal, 0));
  const left = plan.targets.kcal - rest;

  async function save() {
    setBusy(true);
    setProblem("");
    try {
      // Another day means another cheat meal, so the old one goes once the new one is there.
      await planCheatMeal({ link_id: linkId, on_date: date, meal, meal_title: meals.find((m) => m.id === meal)?.title ?? "Extra", note: note.trim(), fit: portionFit(others.filter((it) => it.to !== it.from)) }, now);
      await onDone();
      onClose();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That didn't work. Try again.");
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={now ? `Change ${first}'s cheat meal` : `Give ${first} a cheat meal`} onClose={onClose}
      bottom={
        <>
          {problem && <p role="alert" className="mb-3 text-sm text-rose-300">{problem}</p>}
          <button type="button" disabled={busy || !date} onClick={() => void save()} className={`${PRIMARY} w-full`}>{busy ? "Saving..." : now ? "Save" : `Give it for ${dayWords(date, today)}`}</button>
        </>
      }
    >
      <div className="flex flex-col gap-6 pb-2">
        <div>
          <p className="mb-2 text-sm font-medium">Which day?</p>
          <div role="group" aria-label="Which day?" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {days.map((d) => <button key={d} type="button" aria-pressed={d === date} onClick={() => setDate(d)} className={chip(d === date)}>{capital(dayWords(d, today))}</button>)}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Which meal?</p>
          <div role="group" aria-label="Which meal?" className="flex flex-wrap gap-2">
            {meals.map((m) => <button key={m.id} type="button" aria-pressed={m.id === meal} onClick={() => setMeal(m.id)} className={chip(m.id === meal)}>{m.title}</button>)}
          </div>
          <p className="mt-2 text-xs text-muted">{meal === EXTRA ? "On top of the planned meals." : "Takes the place of this meal on that day."}</p>
        </div>

        <div>
          <p role="status" className="rounded-xl bg-panel px-4 py-3 text-sm tabular-nums-ui">
            The other meals are {rest.toLocaleString()} kcal. {left > 0
              ? <>That leaves about <span className="font-semibold">{left.toLocaleString()} kcal</span> for the cheat meal.</>
              : "That leaves nothing for the cheat meal."}
          </p>
          <details className="mt-2">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-accent">Change the other meals that day</summary>
            <p className="text-xs text-muted">If you like. You can also do this after you see the picture.</p>
            <Portions items={others} onSet={(id, grams) => setChanged({ ...changed, [id]: grams })} />
          </details>
        </div>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          A note for {first}
          <input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Enjoy it. Drink water with it." className={INPUT} />
        </label>
      </div>
    </Sheet>
  );
}
