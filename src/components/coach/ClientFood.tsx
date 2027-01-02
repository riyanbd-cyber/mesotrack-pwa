"use client";

import { useState } from "react";
import { CARD, Pills } from "@/components/ui";
import { dayOf, dayView, dietPlan, foodLabel } from "@/lib/dietDay";
import { getDietValue } from "@/lib/dietStore";
import { DAY_LABELS } from "@/lib/workoutLog";

/** What a client ticked and added on each day of a week. */
export default function ClientFood({ data }: { data: Record<string, unknown> }) {
  const weeks = [...(getDietValue(data, "weeks") ?? [1])].sort((a, b) => b - a);
  const [week, setWeek] = useState(weeks[0]);
  const diet = dietPlan(data);
  if (!diet) return null;

  const goal = diet.plan.targets;
  const swaps = getDietValue(data, `swaps:${week}`) ?? {};
  const days = DAY_LABELS.map((label, i) => {
    const log = dayOf(data, week, i + 1);
    const view = dayView(diet.plan, log, swaps, diet.locked);
    const items = view.meals.flatMap((m) => m.items);
    const ticked = [
      ...items.filter((it) => it.eaten).map((it) => ({ id: it.id, label: it.label, kcal: it.macros.kcal, instead: it.swapped ? it.planned.name : "" })),
      ...view.before.map(({ id, food }) => ({ id, label: foodLabel(food), kcal: food.kcal, instead: "" })),
    ];
    const extra = [
      ...view.meals.flatMap((m) => (m.plate ?? []).map((food) => ({ food, note: `${m.title.toLowerCase()}, not the plan` }))),
      ...(log.extra ?? []).map((food) => ({ food, note: "added" })),
    ];
    return {
      label,
      ticked,
      extra,
      // On a day with nothing logged, everything would look skipped.
      skipped: ticked.length ? items.filter((it) => !it.eaten) : [],
      logged: ticked.length + extra.length > 0,
      total: view.eaten,
    };
  });
  const logged = days.filter((d) => d.logged);
  const average = (key: "kcal" | "p") => Math.round(logged.reduce((sum, d) => sum + d.total[key], 0) / logged.length);

  return (
    <section aria-label="What they ate">
      <h2 className="mb-3 text-base font-semibold">What they ate</h2>
      {weeks.length > 1 && (
        <div className="-mx-2.5 mb-3 sm:mx-0">
          <Pills label="Diet week" options={weeks.map((w) => ({ id: String(w), label: `Week ${w}` }))} value={String(week)} onChange={(id) => setWeek(Number(id))} />
        </div>
      )}
      <div className={CARD}>
        {logged.length === 0 ? (
          <p className="text-sm text-muted">Nothing logged in week {week} yet.</p>
        ) : (
          <>
            <p className="text-2xl font-bold tracking-tight tabular-nums-ui">
              {average("kcal").toLocaleString()}
              <span className="ml-2 text-sm font-normal tracking-normal text-muted">of {goal.kcal.toLocaleString()} kcal a day</span>
            </p>
            <p className="mt-1 text-sm text-muted tabular-nums-ui">
              {average("p")} of {goal.p}g protein · average of {logged.length} logged {logged.length === 1 ? "day" : "days"}
            </p>
            <ul className="mt-4 divide-y divide-line border-t border-line">
              {days.map((d) => (
                <li key={d.label}>
                  {d.logged ? (
                    <details>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm">
                        <span className="font-medium">{d.label}</span>
                        <span className="text-right text-muted tabular-nums-ui">
                          <span className="text-fg">{Math.round(d.total.kcal).toLocaleString()} kcal</span> · {Math.round(d.total.p)}g protein
                          <span aria-hidden="true" className="ml-2">⌄</span>
                        </span>
                      </summary>
                      <ul className="flex flex-col gap-1.5 pb-4 text-sm">
                        {d.ticked.map((it) => (
                          <Food key={it.id} name={it.label} kcal={it.kcal} note={it.instead && `instead of ${it.instead}`} />
                        ))}
                        {d.extra.map(({ food, note }, i) => (
                          <Food key={`extra-${i}`} name={`${food.name}${food.amount ? `, ${food.amount}` : food.grams ? `, ${food.grams}g` : ""}${food.oil ? `, ${food.oil} ml oil` : ""}`} kcal={food.kcal} note={note} />
                        ))}
                        {d.skipped.length > 0 && (
                          <li className="mt-1 text-xs leading-relaxed text-muted">Not ticked: {d.skipped.map((it) => it.food.name).join(", ")}</li>
                        )}
                      </ul>
                    </details>
                  ) : (
                    <p className="flex justify-between py-3 text-sm text-muted">
                      <span>{d.label}</span>
                      <span>Nothing logged</span>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

function Food({ name, kcal, note }: { name: string; kcal: number; note?: string }) {
  return (
    <li className="flex justify-between gap-4">
      <span className="min-w-0 break-words">
        {name}
        {note && <span className="text-muted"> ({note})</span>}
      </span>
      <span className="shrink-0 text-muted tabular-nums-ui">{Math.round(kcal)} kcal</span>
    </li>
  );
}
