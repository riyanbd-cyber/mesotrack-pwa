"use client";

import { useState } from "react";
import LineChart, { type Point } from "@/components/LineChart";
import { CARD } from "@/components/ui";
import type { ProgressData, Session } from "@/lib/coach";
import type { DietDay } from "@/lib/dietStore";
import { DAY_LABELS, splitOf } from "@/lib/workoutLog";

const RECENT = 12;
const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** Every logged day in order: week 1 Sunday first. */
function dietDays(diet: Record<string, unknown>) {
  return Object.entries(diet)
    .flatMap(([key, value]) => {
      const match = key.match(/^day:(\d+):([1-7])$/);
      return match && value ? [{ week: Number(match[1]), day: Number(match[2]), log: value as DietDay }] : [];
    })
    .sort((a, b) => a.week - b.week || a.day - b.day);
}

function dietWeeks(days: ReturnType<typeof dietDays>) {
  return [...new Set(days.map((d) => d.week))].reverse().map((week) => {
    const logs = days.filter((d) => d.week === week).map((d) => d.log);
    return {
      week,
      logged: logs.filter((d) => Object.values(d.eaten ?? {}).some(Boolean) || d.extra?.length).length,
      weight: avg(logs.map((d) => Number(d.weightKg)).filter((n) => n > 0)),
      waist: avg(logs.map((d) => Number(d.waistIn)).filter((n) => n > 0)),
    };
  });
}

type Lift = { id: string; name: string; best: { load: number; reps: number; max: number }; points: Point[] };

/** Estimated one-rep max (Epley). Only sets of 12 reps or fewer, where the estimate is fair. */
function bestLifts({ sessions, exercises }: ProgressData): Lift[] {
  const lifts = new Map<string, Lift>();
  for (const session of [...sessions].reverse()) {
    const top = new Map<string, Lift["best"]>();
    for (const s of session.sets) {
      const load = Number(s.load);
      if (s.set_type === "W" || load <= 0 || s.reps < 1 || s.reps > 12) continue;
      const max = s.reps === 1 ? load : load * (1 + s.reps / 30);
      if (max > (top.get(s.exercise_id)?.max ?? 0)) top.set(s.exercise_id, { load, reps: s.reps, max });
    }
    for (const [id, best] of top) {
      const lift = lifts.get(id) ?? { id, name: exercises.find((e) => e.id === id)?.name ?? "Exercise", best, points: [] };
      if (best.max > lift.best.max) lift.best = best;
      lift.points.push({ label: session.created_at ? shortDate(session.created_at) : "Earlier", value: Math.round(best.max) });
      lifts.set(id, lift);
    }
  }
  return [...lifts.values()].sort((a, b) => b.points.length - a.points.length || b.best.max - a.best.max);
}

/** Weight, strength and history, for yourself or for one of your clients. */
export default function ProgressView(data: ProgressData) {
  const { sessions, diet } = data;
  const [now] = useState(() => Date.now());
  const days = dietDays(diet);
  const weeks = dietWeeks(days);
  const weights: Point[] = days
    .filter((d) => Number(d.log.weightKg) > 0)
    .map((d) => ({ label: `Week ${d.week}, ${DAY_LABELS[d.day - 1]}`, value: Number(d.log.weightKg) }));
  const lifts = bestLifts(data);
  const since = (n: number) => sessions.filter((s) => s.created_at && now - Date.parse(s.created_at) < n * 86_400_000);
  const volume = since(7).reduce((sum, s) => sum + sessionVolume(s), 0);

  return (
    <div className="flex flex-col gap-8">
      <dl className="grid grid-cols-3 gap-2">
        {[
          ["Workouts, last 7 days", String(since(7).length)],
          ["Workouts, last 30 days", String(since(30).length)],
          ["Kg lifted, last 7 days", Math.round(volume).toLocaleString()],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col justify-between gap-2 rounded-2xl bg-panel p-4">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-lg font-bold sm:text-2xl">{value}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h2 className="mb-3 text-base font-semibold">Weight and meals</h2>
        {weeks.length === 0 ? (
          <p className="text-sm text-muted">Nothing logged yet. Weight and meals from the Diet page show up here.</p>
        ) : (
          <div className={`${CARD} flex flex-col gap-6`}>
            {weights.length > 1 && <LineChart title="Weight" points={weights} unit="kg" />}
            <table className="w-full text-left text-sm tabular-nums-ui">
              <thead className="text-xs text-muted">
                <tr>
                  {["Week", "Meals logged", "Weight", "Waist"].map((h) => (
                    <th key={h} className="pb-2.5 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.map((w) => (
                  <tr key={w.week} className="border-t border-line">
                    <td className="py-3">{w.week}</td>
                    <td>{w.logged} of 7 days</td>
                    <td>{w.weight ? `${w.weight.toFixed(1)} kg` : "–"}</td>
                    <td>{w.waist ? `${w.waist.toFixed(1)} in` : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {lifts.length > 0 && <Lifts lifts={lifts} />}

      <section>
        <h2 className="mb-3 text-base font-semibold">Recent workouts</h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted">No finished workouts yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.slice(0, RECENT).map((s) => <SessionCard key={s.id} session={s} exercises={data.exercises} days={data.days} />)}
          </ul>
        )}
      </section>
    </div>
  );
}

function Lifts({ lifts }: { lifts: Lift[] }) {
  const [picked, setPicked] = useState(lifts[0].id);
  const [all, setAll] = useState(false);
  const lift = lifts.find((l) => l.id === picked) ?? lifts[0];
  return (
    <section>
      <h2 className="mb-3 text-base font-semibold">Best lifts</h2>
      <div className={CARD}>
        {lift.points.length > 1 && (
          <div className="mb-6">
            <LineChart key={lift.id} title={`${lift.name}, estimated one-rep max`} points={lift.points} unit="kg" />
          </div>
        )}
        <ul className="divide-y divide-line">
          {lifts.slice(0, all ? undefined : 6).map((l) => (
            <li key={l.id}>
              <button
                type="button"
                aria-pressed={l.id === lift.id}
                onClick={() => setPicked(l.id)}
                className="flex w-full cursor-pointer items-center justify-between gap-4 py-3 text-left text-sm"
              >
                <span className={l.id === lift.id ? "font-semibold" : ""}>{l.name}</span>
                <span className="shrink-0 text-right tabular-nums-ui">
                  {l.best.load} kg × {l.best.reps}
                  <span className="block text-xs text-muted">about {Math.round(l.best.max)} kg for one</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {lifts.length > 6 && !all && (
          <button type="button" onClick={() => setAll(true)} className="mt-2 cursor-pointer py-2 text-sm font-medium text-muted hover:text-fg">
            Show all {lifts.length}
          </button>
        )}
      </div>
    </section>
  );
}

const sessionVolume = (session: Session) =>
  session.sets.reduce(
    (total, s) => total + s.load * s.reps + (s.sub_sets ?? []).reduce((t, d) => t + d.load * d.reps, 0),
    0
  );

function SessionCard({ session, exercises, days }: Pick<ProgressData, "exercises" | "days"> & { session: Session }) {
  const title = splitOf(days.find((d) => d.id === session.schedule_day_id)?.title) || "Workout";
  const volume = sessionVolume(session);
  const ids = [...new Set(session.sets.map((s) => s.exercise_id))];

  return (
    <li>
      <details className={CARD}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
          <span>
            <span className="block font-medium">{title}</span>
            <span className="mt-0.5 block text-xs text-muted">
              {session.created_at
                ? new Date(session.created_at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })
                : "Date not recorded"}
              {" · "}{session.sets.length} {session.sets.length === 1 ? "set" : "sets"} · {Math.round(volume).toLocaleString()} kg lifted
            </span>
          </span>
          <span aria-hidden="true" className="text-muted">⌄</span>
        </summary>
        {ids.map((id) => (
          <div key={id} className="mt-4 text-sm">
            <p className="font-medium">{exercises.find((e) => e.id === id)?.name ?? "Exercise"}</p>
            <ul className="mt-1 space-y-1 text-muted tabular-nums-ui">
              {session.sets.filter((s) => s.exercise_id === id).map((s) => (
                <li key={s.set_number}>
                  {s.set_number}. {s.load} kg × {s.reps}
                  {s.rir !== null && ` @ ${s.rir} RIR`}
                  {s.sub_sets?.map((d, i) => <span key={i}> → {d.load} kg × {d.reps}</span>)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </details>
    </li>
  );
}
