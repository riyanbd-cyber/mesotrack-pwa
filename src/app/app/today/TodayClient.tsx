"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import CallReminder from "@/components/calls/CallReminder";
import CheckInReminder from "@/components/CheckInReminder";
import RamadanToday, { RamadanInvite } from "@/components/ramadan/RamadanToday";
import InstallApp from "@/components/InstallApp";
import Welcome from "@/components/Welcome";
import { CARD, LoadError, PRIMARY, SECONDARY } from "@/components/ui";
import { getWorkoutDates } from "@/lib/coach";
import { dietToday } from "@/lib/dietDay";
import { getDietValue, useDietStore } from "@/lib/dietStore";
import { isPlanNew } from "@/lib/planNews";
import { ramadanView, weekdayOf } from "@/lib/ramadan";
import { trainedThisWeek, weekStreak } from "@/lib/stats";
import { useLoad } from "@/lib/useLoad";
import { useNow } from "@/lib/useNow";
import { useWorkoutPlan } from "@/lib/useWorkoutPlan";
import { DAY_LABELS, splitOf, type Exercise, type ScheduleDay } from "@/lib/workoutLog";

const LONG_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function TodayClient({ userId }: { userId: string }) {
  const { plan, error, load, actions } = useWorkoutPlan();
  const history = useLoad(useCallback(() => getWorkoutDates(userId), [userId]));
  const { reload } = history;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    // An app on the home screen can stay open for days: catch up whenever it's opened again.
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      setNow(new Date());
      void reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);
  const [welcome, setWelcome] = useState<"auto" | "open" | "closed">("auto");
  const diet = useDietStore();
  const ramadan = diet.phase === "ready" ? getDietValue(diet.data, "ramadan") : null;
  const clockNow = useNow();
  const fasting = ramadan?.on ? ramadanView(ramadan, clockNow) : null;
  const evening = fasting && "evening" in fasting ? fasting.evening : null;
  const skipKey = `mesotrack_welcome_done_${userId}`;

  const ready = plan && (history.data || history.error);
  const exercisesPlanned = plan?.days.reduce((n, d) => n + d.routine_slots.length, 0) ?? 0;
  // A new account's plan holds one example exercise.
  const isNew = Boolean(ready && history.data?.length === 0 && exercisesPlanned <= 1);

  function closeWelcome() {
    setWelcome("closed");
    try {
      localStorage.setItem(skipKey, "1");
    } catch {}
  }

  if (ready && (welcome === "open" || (welcome === "auto" && isNew && !localStorage.getItem(skipKey)))) {
    return (
      <main className="mx-auto max-w-xl px-4 py-8">
        {/* Kept open while the new plan loads, so its last step can show. */}
        <Welcome onPick={(id) => { setWelcome("open"); return actions.applyProgram(id); }} onClose={closeWelcome} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      {/* Only once loaded: the server's date can differ from this person's. */}
      <p className="min-h-5 text-sm text-muted">{ready && now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">Today</h1>
      {ready ? (
        <div className="flex flex-col gap-4">
          {ramadan && evening !== null ? (
            <RamadanToday settings={ramadan} now={clockNow} data={diet.data} workout={eveningWorkout(plan.days, history.data ?? [], now, weekdayOf(evening))} />
          ) : (
            <>
              {diet.phase === "ready" && <RamadanInvite settings={ramadan} now={clockNow} />}
              <WorkoutCard days={plan.days} exercises={plan.exercises} dates={history.data ?? []} now={now} />
            </>
          )}
          <DietCard now={now} />
          <CallReminder userId={userId} />
          <CheckInReminder userId={userId} />
          {history.data && <WeekCard dates={history.data} now={now} />}
          <InstallApp canHide />
          <Link href="/app/feedback" className="self-center py-2 text-sm text-muted hover:text-fg">Something wrong or missing? Tell us</Link>
        </div>
      ) : error ? (
        <LoadError message={error} onRetry={() => void load()} />
      ) : (
        <p className="text-sm text-muted">Loading...</p>
      )}
    </main>
  );
}

const isRest = (day?: ScheduleDay) => !day || day.day_type === "rest" || splitOf(day.title) === "Rest & Recovery";

/** The workout for an evening, or null on a rest day. */
function eveningWorkout(days: ScheduleDay[], dates: string[], now: Date, weekday: number) {
  const day = days.find((d) => d.day_index === weekday);
  if (!day || isRest(day) || !day.routine_slots.length) return null;
  return { title: splitOf(day.title) || "Workout", exercises: day.routine_slots.length, done: trainedThisWeek(dates, now).has(weekday) };
}

function WorkoutCard({ days, exercises, dates, now }: { days: ScheduleDay[]; exercises: Exercise[]; dates: string[]; now: Date }) {
  const today = days.find((d) => d.day_index === now.getDay());
  const done = trainedThisWeek(dates, now).has(now.getDay());
  const names = (today?.routine_slots ?? []).map((s) => exercises.find((e) => e.id === s.exercise_id)?.name).filter(Boolean);
  const sets = (today?.routine_slots ?? []).reduce((n, s) => n + s.prescribed_sets.length, 0);
  const next = [1, 2, 3, 4, 5, 6]
    .map((n) => days.find((d) => d.day_index === (now.getDay() + n) % 7))
    .find((d) => !isRest(d) && d!.routine_slots.length);
  const nextLine = next && `Next: ${splitOf(next.title) || "Workout"} on ${LONG_DAYS[next.day_index]}`;

  if (done || isRest(today)) {
    return (
      <section aria-label="Workout" className={CARD}>
        <h2 className="text-xl font-bold tracking-tight">{done ? "Workout done ✓" : "Rest day"}</h2>
        <p className="mt-1 text-sm text-muted">{nextLine ?? (done ? "Nice work." : "Nothing planned for the coming days.")}</p>
        <Link href="/app/workout" className="mt-3 inline-block py-1 text-sm font-medium text-accent">See your workouts</Link>
      </section>
    );
  }
  return (
    <section aria-label="Workout" className={CARD}>
      <h2 className="text-xl font-bold tracking-tight">{splitOf(today?.title) || "Workout"}</h2>
      <p className="mt-1 text-sm text-muted">
        {names.length === 0
          ? "No exercises yet. Add some, or pick a ready-made program."
          : `${names.length} ${names.length === 1 ? "exercise" : "exercises"} · ${sets} ${sets === 1 ? "set" : "sets"}`}
      </p>
      {names.length > 0 && (
        <p className="mt-3 text-sm">{names.slice(0, 3).join(", ")}{names.length > 3 && ` and ${names.length - 3} more`}</p>
      )}
      <Link href="/app/workout" className={`${PRIMARY} mt-5 block`}>{names.length ? "Start workout" : "Set up this day"}</Link>
    </section>
  );
}

function DietCard({ now }: { now: Date }) {
  const { phase, data } = useDietStore();
  const diet = phase === "ready" ? dietToday(data, now) : null;
  const plan = getDietValue(data, "plan");
  if (!diet) {
    return (
      <section aria-label="Diet" className={CARD}>
        <h2 className="text-base font-semibold">Diet</h2>
        {phase === "ready" ? (
          <>
            <p className="mt-1 text-sm text-muted">Get your daily calories and meals. It takes a minute.</p>
            <Link href="/app/diet" className={`${SECONDARY} mt-4 block`}>Set up your diet</Link>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted">{phase === "error" ? "Couldn't load your diet. Check your connection." : "Loading..."}</p>
        )}
      </section>
    );
  }
  const { eaten, goal } = diet;
  const left = Math.round(goal.kcal - eaten.kcal);
  const protein = Math.round(goal.p - eaten.p);
  return (
    <Link href="/app/diet" className={`${CARD} block`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-base font-semibold">
          Diet{plan && isPlanNew(plan) && <span className="ml-2 text-sm font-medium text-accent">New plan from {plan.coachName}</span>}
        </h2>
        <span className="shrink-0 text-xs text-muted tabular-nums-ui">{Math.round(eaten.kcal).toLocaleString()} of {goal.kcal.toLocaleString()} kcal</span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums-ui">
        {Math.abs(left).toLocaleString()}
        <span className="ml-2 text-base font-normal tracking-normal text-muted">kcal {left >= 0 ? "left" : "over"}</span>
      </p>
      <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-field">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (eaten.kcal / goal.kcal) * 100)}%` }} />
      </span>
      <p className="mt-3 text-sm text-muted">{protein > 0 ? `${protein}g protein to go` : "Protein goal reached ✓"}</p>
    </Link>
  );
}

function WeekCard({ dates, now }: { dates: string[]; now: Date }) {
  const trained = trainedThisWeek(dates, now);
  const streak = weekStreak(dates, now);
  return (
    <Link href="/app/progress" className={`${CARD} block`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-base font-semibold">This week</h2>
        <span className="text-xs text-muted">{trained.size} {trained.size === 1 ? "day" : "days"} trained</span>
      </div>
      <ul className="mt-4 grid grid-cols-7 gap-1 text-center text-xs text-muted">
        {DAY_LABELS.map((label, i) => (
          <li key={label} className={i === now.getDay() ? "font-semibold text-fg" : ""}>
            <span
              aria-hidden="true"
              className={`mx-auto mb-1.5 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                trained.has(i) ? "bg-accent text-ink" : i === now.getDay() ? "bg-field ring-1 ring-accent" : "bg-field"
              }`}
            >
              {trained.has(i) && "✓"}
            </span>
            {label}
            {trained.has(i) && <span className="sr-only"> trained</span>}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm">
        {streak > 0
          ? <><span className="font-semibold text-accent">{streak} {streak === 1 ? "week" : "weeks"} in a row.</span>{trained.size ? "" : " Train this week to keep it."}</>
          : <span className="text-muted">Finish a workout to start your weekly streak.</span>}
      </p>
    </Link>
  );
}
