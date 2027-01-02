"use client";

import Link from "next/link";
import { CARD } from "@/components/ui";
import { addUp, buildMeals } from "@/lib/dietPlanEngine";
import { dayOf, dayView, dietPlan, activeDietWeek, type DayView } from "@/lib/dietDay";
import { getDietValue, type DietSnapshot } from "@/lib/dietStore";
import { clock, eveningTimes, weekdayOf, type RamadanSettings } from "@/lib/ramadan";

/** Without `exercises` it's only an example. */
export type EveningWorkout = { title: string; exercises?: number; done: boolean } | null;

const IDEAS: Record<string, string> = {
  "ramadan-iftar": "Dates, water, chola, an egg and fruit",
  "ramadan-dinner": "Rice, chicken or fish, and vegetables",
  "ramadan-sehri": "Rice, fish or eggs, dal, doi and a banana",
};

/** "Dates, chola, boiled egg": the foods without how they're measured. */
function names(meal: DayView["meals"][number]) {
  const text = meal.items.filter((it) => !/\boil\b/i.test(it.food.name)).map((it) => it.food.name.split(/[(,/]/)[0].trim().toLowerCase()).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Iftar, training, dinner and sehri, in the order they come. */
export default function RamadanEvening({ settings, evening, now, data, workout, title }: {
  settings: RamadanSettings;
  /** The day the evening belongs to. */
  evening: number;
  now: number;
  data: DietSnapshot["data"];
  workout: EveningWorkout;
  title: string;
}) {
  const times = eveningTimes(settings, evening, Boolean(workout));
  const diet = dietPlan(data, now);
  const { week } = activeDietWeek(data);
  const viewOn = (day: number) => diet && !diet.coach
    ? dayView({ targets: diet.plan.targets, meals: buildMeals(diet.plan.targets, true) }, dayOf(data, week, weekdayOf(day) + 1), getDietValue(data, `swaps:${week}`) ?? {})
    : null;
  // Sehri is eaten the next morning, so it's on that day's plan.
  const meals = [...(viewOn(evening)?.meals.slice(1) ?? []), ...(viewOn(evening + 1)?.meals.slice(0, 1) ?? [])];

  function meal(id: string, name: string, time: number, extra = "") {
    const found = meals.find((m) => m.id === id);
    return {
      id, name, time, href: "/app/diet", done: false,
      side: found ? `${Math.round(addUp(found.items.map((it) => it.macros)).kcal)} kcal` : "",
      text: diet?.coach ? `From ${diet.coach.coachName}'s plan` : found ? names(found) : IDEAS[id],
      extra,
    };
  }
  const rows = [
    meal("ramadan-iftar", "Iftar", times.iftar),
    ...(workout
      ? [{
          id: "workout", name: workout.title, time: times.workout, href: "/app/workout", done: workout.done, extra: "",
          side: workout.done ? "Done" : workout.exercises ? "Start" : "",
          text: [
            workout.exercises && `${workout.exercises} ${workout.exercises === 1 ? "exercise" : "exercises"}`,
            settings.train === "iftar" ? "after a light iftar" : "after Taraweeh",
          ].filter(Boolean).join(", ").replace(/^a/, "A"),
        }]
      : []),
    meal("ramadan-dinner", "Dinner", times.dinner),
    meal("ramadan-sehri", "Sehri", times.sehri, `Finish by ${clock(times.sehriEnds)}`),
  ].sort((a, b) => a.time - b.time);

  return (
    <section aria-label={title} className={CARD}>
      <h2 className="mb-4 text-base font-semibold">{title}</h2>
      <ol>
        {rows.map((row, i) => {
          const passed = row.done || now > row.time + 90 * 60_000;
          return (
            <li key={row.id}>
              <Link href={row.href} className="flex gap-3">
                <span className={`w-[68px] shrink-0 pt-px text-right text-sm font-semibold tabular-nums-ui ${passed ? "text-muted" : ""}`}>{clock(row.time)}</span>
                <span aria-hidden="true" className="flex w-3.5 shrink-0 flex-col items-center">
                  <span className={`mt-1 h-3 w-3 rounded-full ${passed ? "bg-line" : row.id === "workout" ? "border-2 border-accent" : "bg-accent"}`} />
                  {i < rows.length - 1 && <span className="mt-1 w-0.5 flex-1 bg-line" />}
                </span>
                <span className={`min-w-0 flex-1 ${i < rows.length - 1 ? "pb-5" : ""}`}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className={`font-semibold ${passed ? "text-muted" : ""}`}>{row.name}</span>
                    <span className={`shrink-0 text-[13px] tabular-nums-ui ${row.side === "Start" ? "font-semibold text-accent" : "text-muted"}`}>{row.side}</span>
                  </span>
                  <span className="mt-0.5 block text-sm leading-snug text-muted">{row.text}</span>
                  {row.extra && <span className="mt-0.5 block text-sm font-medium">{row.extra}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      {diet?.coach && <p className="mt-4 text-sm text-muted">Your coach&apos;s meals stay as they are. Ask {diet.coach.coachName} to fit them to iftar and sehri.</p>}
    </section>
  );
}
