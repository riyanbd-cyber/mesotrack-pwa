"use client";

import { CARD } from "@/components/ui";
import type { Session } from "@/lib/coach";
import type { DietDay } from "@/lib/dietStore";
import type { Exercise, ScheduleDay } from "@/lib/workoutLog";
import { splitOf } from "@/lib/workoutLog";

const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

function dietWeeks(diet: Record<string, unknown>) {
  const weeks = new Map<number, DietDay[]>();
  for (const [key, value] of Object.entries(diet)) {
    const match = key.match(/^day:(\d+):[1-7]$/);
    if (match) weeks.set(Number(match[1]), [...(weeks.get(Number(match[1])) ?? []), value as DietDay]);
  }
  return [...weeks]
    .sort(([a], [b]) => b - a)
    .map(([week, days]) => ({
      week,
      logged: days.filter((d) => Object.values(d.eaten ?? {}).some(Boolean)).length,
      weight: avg(days.map((d) => Number(d.weightKg)).filter((n) => n > 0)),
      waist: avg(days.map((d) => Number(d.waistIn)).filter((n) => n > 0)),
    }));
}

export default function ClientProgress({
  sessions,
  diet,
  exercises,
  days,
}: {
  sessions: Session[];
  diet: Record<string, unknown>;
  exercises: Exercise[];
  days: ScheduleDay[];
}) {
  const weeks = dietWeeks(diet);

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mb-3 text-base font-semibold">Weight and meals</h2>
        {weeks.length === 0 ? (
          <p className="text-sm text-muted">Nothing logged yet.</p>
        ) : (
          <div className="rounded-2xl bg-panel px-5 py-2">
            <table className="w-full text-left text-sm tabular-nums-ui">
              <thead className="text-xs text-muted">
                <tr>
                  {["Week", "Meals logged", "Weight", "Waist"].map((h) => (
                    <th key={h} className="py-2.5 font-medium">{h}</th>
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

      <section>
        <h2 className="mb-3 text-base font-semibold">Recent workouts</h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted">No finished workouts yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sessions.map((s) => <SessionCard key={s.id} session={s} exercises={exercises} days={days} />)}
          </ul>
        )}
      </section>
    </div>
  );
}

function SessionCard({ session, exercises, days }: { session: Session; exercises: Exercise[]; days: ScheduleDay[] }) {
  const title = splitOf(days.find((d) => d.id === session.schedule_day_id)?.title) || "Workout";
  const volume = session.sets.reduce(
    (total, s) => total + s.load * s.reps + (s.sub_sets ?? []).reduce((t, d) => t + d.load * d.reps, 0),
    0
  );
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
              {" · "}{session.sets.length} sets · {Math.round(volume).toLocaleString()} kg lifted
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
