/** Estimated one-rep max (Epley). Zero for sets where the estimate isn't fair: no weight, or more than 12 reps. */
export function oneRepMax(load: number, reps: number): number {
  if (!(load > 0) || reps < 1 || reps > 12) return 0;
  return reps === 1 ? load : load * (1 + reps / 30);
}

/** The Sunday that starts a date's week, `back` weeks earlier. Weeks start on Sunday everywhere in the app. */
function weekStart(date: Date, back = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay() - back * 7).getTime();
}

/** Weekdays (0 is Sunday) with a workout this week. */
export function trainedThisWeek(dates: string[], now = new Date()): Set<number> {
  const start = weekStart(now);
  return new Set(dates.map((d) => new Date(d)).filter((d) => weekStart(d) === start).map((d) => d.getDay()));
}

/** Weeks in a row with a workout. This week counts once you train, and doesn't break the row before that. */
export function weekStreak(dates: string[], now = new Date()): number {
  const weeks = new Set(dates.map((d) => weekStart(new Date(d))));
  const first = weeks.has(weekStart(now)) ? 0 : 1;
  let streak = 0;
  while (weeks.has(weekStart(now, first + streak))) streak++;
  return streak;
}

export type NewBest = { name: string; load: number; reps: number };
type DoneSet = { exerciseId: string; name: string; type: string; load: number; reps: number };

/** Exercises where today's top set beats everything before it. A first time isn't a "new best". */
export function newBests(sets: DoneSet[], before: Record<string, number>): NewBest[] {
  const top = new Map<string, NewBest & { max: number }>();
  for (const { exerciseId, name, type, load, reps } of sets) {
    const max = type === "W" ? 0 : oneRepMax(load, reps);
    const old = before[exerciseId];
    if (old > 0 && max > old + 0.01 && max > (top.get(exerciseId)?.max ?? 0)) top.set(exerciseId, { name, load, reps, max });
  }
  return [...top.values()].map(({ name, load, reps }) => ({ name, load, reps }));
}
