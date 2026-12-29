import type { NewBest } from "@/lib/stats";

/** Shown in place of the Finish button once a workout is saved. */
export default function WorkoutSummary({ savedAt, sets, volume, bests, streak, onAgain }: {
  savedAt: string;
  sets: number;
  volume: number;
  bests: NewBest[];
  streak: number;
  onAgain: () => void;
}) {
  return (
    <section aria-label="Workout summary" className="relative overflow-hidden rounded-2xl bg-panel p-6 text-center">
      {bests.length > 0 && <Confetti />}
      <p className="text-2xl font-bold tracking-tight">Workout done</p>
      <p className="mt-1 text-sm text-muted">
        {new Date(savedAt).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}
      </p>
      <p className="mt-5 text-lg font-semibold tabular-nums-ui">
        {sets} {sets === 1 ? "set" : "sets"}{volume > 0 && ` · ${volume.toLocaleString()} kg lifted`}
      </p>
      {bests.length > 0 && (
        <div className="pop mt-5 rounded-xl bg-accent/15 px-4 py-3 text-sm">
          <p className="font-semibold text-accent">{bests.length === 1 ? "New best lift!" : `${bests.length} new best lifts!`}</p>
          <ul className="mt-1 tabular-nums-ui">
            {bests.map((b) => <li key={b.name}>{b.name}: {b.load} kg × {b.reps}</li>)}
          </ul>
        </div>
      )}
      {streak > 0 && (
        <p className="mt-5 text-sm font-medium text-accent">
          {streak === 1 ? "First week of your streak. Train next week to keep it." : `${streak} weeks in a row. Keep it going!`}
        </p>
      )}
      <button type="button" onClick={onAgain} className="mt-5 cursor-pointer py-1 text-sm font-medium text-muted hover:text-fg">
        Start this workout again
      </button>
    </section>
  );
}

function Confetti() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0">
      {Array.from({ length: 18 }, (_, i) => (
        <span
          key={i}
          className={`confetti absolute h-2.5 w-1.5 rounded-sm ${["bg-accent", "bg-fg", "bg-amber-300"][i % 3]}`}
          style={{ left: `${(i * 37 + 5) % 100}%`, animationDelay: `${(i * 70) % 500}ms` }}
        />
      ))}
    </span>
  );
}
