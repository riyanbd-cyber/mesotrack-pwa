"use client";

import { useState } from "react";
import CoachNote from "@/components/workout/CoachNote";
import ExerciseNameInput from "@/components/workout/ExerciseNameInput";
import Programs from "@/components/workout/Programs";
import WorkoutSummary from "@/components/workout/WorkoutSummary";
import SetRow, { SET_GRID } from "@/components/workout/SetRow";
import { newBests, type NewBest } from "@/lib/stats";
import { useSwipeHint } from "@/lib/swipeHint";
import { useSetRemoval } from "@/lib/useSetRemoval";
import type { PlanActions } from "@/lib/useWorkoutPlan";
import {
  DAY_LABELS,
  EMPTY_LOG,
  SPLITS,
  beatsLast,
  doneSubSets,
  readJson,
  readPrev,
  setType,
  setVolume,
  splitOf,
  writeJson,
  type Exercise,
  type PrevSet,
  type ScheduleDay,
  type WeekLogs,
} from "@/lib/workoutLog";

const EXERCISE_LIST_ID = "exercise-names";

export type SaveResult = "saved" | "saved-without-drops" | "queued" | "failed";
export type WorkoutActions = PlanActions & {
  save: (dayId: string, sets: Record<string, unknown>[]) => Promise<SaveResult>;
  /** Best estimated one-rep max so far, by exercise. Empty when it can't be loaded. */
  bests: (exerciseIds: string[]) => Promise<Record<string, number>>;
  /** Weeks in a row with a workout, or 0 when it can't be loaded. */
  streak: () => Promise<number>;
};

/** Client-only. Give it `key={storageKey}` so each week keeps its own log. */
export default function WorkoutDay({
  storageKey,
  prevKey,
  days,
  exercises,
  coached,
  actions,
  onSetDone,
}: {
  storageKey: string;
  prevKey: string;
  days: ScheduleDay[];
  exercises: Exercise[];
  /** Has a coach right now, who can read notes. */
  coached: boolean;
  actions: WorkoutActions;
  onSetDone: () => void;
}) {
  const [dayIndex, setDayIndex] = useState(() => new Date().getDay());
  const [logs, setLogs] = useState<WeekLogs>(() => readJson(storageKey, {}));
  const [prev, setPrev] = useState<Record<string, PrevSet>>(() => readPrev(prevKey));
  /** The set touched last. Its buttons stay until it's ticked; then the next set gets them. */
  const [touched, setTouched] = useState("");
  const [adding, setAdding] = useState(false);
  const [writing, setWriting] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [summary, setSummary] = useState<{ dayId: string; bests: NewBest[]; streak: number } | null>(null);

  const { removed, canUndo, remove, undo } = useSetRemoval();
  const firstVisits = useSwipeHint();
  const swipeHint = firstVisits && !removed.length;

  const day = days.find((d) => d.day_index === dayIndex);

  function changeLogs(change: (current: WeekLogs) => WeekLogs) {
    setLogs((current) => {
      const next = change(current);
      writeJson(storageKey, next);
      return next;
    });
  }

  const daySets = (d?: ScheduleDay) =>
    (d?.routine_slots ?? []).flatMap((slot) =>
      slot.prescribed_sets.filter((set) => !removed.includes(set.id)).map((set) => {
        const log = logs[set.id] ?? EMPTY_LOG;
        const last: PrevSet | undefined = log.savedAt ? log.last : prev[`${slot.exercise_id}:${set.set_number}`];
        return { slot, set, log, prev: last };
      })
    );

  const sets = daySets(day);
  const done = sets.filter((s) => s.log.done);
  const unsaved = done.filter((s) => !s.log.savedAt);
  const lastSaved = done.map((s) => s.log.savedAt ?? "").sort().at(-1);
  const open = sets.filter((s) => !s.log.done && !s.log.savedAt);
  const slotOfTouched = sets.find((s) => s.set.id === touched)?.slot.id;
  const activeId = (
    open.find((s) => s.set.id === touched) ?? open.find((s) => s.slot.id === slotOfTouched) ?? open[0]
  )?.set.id;
  const split = splitOf(day?.title);
  const volume = Math.round(done.reduce((sum, s) => sum + setVolume(setType(s.set), s.log), 0));
  const better = done.filter((s) => beatsLast(s.log, s.prev)).length;

  async function finish() {
    if (!day || !unsaved.length || saving) return;
    setSaving(true);
    setNotice("");
    const rows = unsaved.map(({ slot, set, log }) => {
      const type = setType(set);
      const subs = doneSubSets(type, log);
      return {
        exercise_id: slot.exercise_id,
        set_number: set.set_number,
        set_type: type,
        reps: Number(log.reps) || 0,
        load: Number(log.load) || 0,
        unit: "kg",
        rir: log.rir === "" ? null : Number(log.rir),
        partials: Number(log.partials) || 0,
        ...(subs.length ? { sub_sets: subs } : {}),
      };
    });

    // Looked up first, so today's own sets aren't part of "before".
    const before = await actions.bests(rows.map((r) => r.exercise_id));
    const result = await actions.save(day.id, rows);
    setSaving(false);
    if (result === "failed") {
      setNotice("Couldn't save your workout. Your sets are still here, so try again.");
      return;
    }

    const savedAt = new Date().toISOString();
    changeLogs((current) => ({
      ...current,
      ...Object.fromEntries(unsaved.map(({ set, log, prev: last }) => [set.id, { ...log, savedAt, last }])),
    }));
    // From now on this is "last time", next week included.
    const nextPrev = { ...prev };
    for (const { slot, set, log } of unsaved) {
      nextPrev[`${slot.exercise_id}:${set.set_number}`] = {
        load: Number(log.load) || 0,
        reps: Number(log.reps) || 0,
        rir: log.rir === "" ? null : Number(log.rir),
        subs: doneSubSets(setType(set), log),
      };
    }
    setPrev(nextPrev);
    writeJson(prevKey, nextPrev);
    const bests = newBests(
      rows.map((r) => ({
        exerciseId: r.exercise_id, name: exercises.find((e) => e.id === r.exercise_id)?.name ?? "Exercise",
        type: r.set_type, load: r.load, reps: r.reps,
      })),
      before
    );
    setSummary({ dayId: day.id, bests, streak: 0 });
    void actions.streak().then((streak) => setSummary((r) => (r?.dayId === day.id ? { ...r, streak } : r)));
    if (result === "queued") setNotice("Saved on this device. It goes to your account once you're back online.");
    if (result === "saved-without-drops") {
      setNotice("Workout saved. Your drops are only on this device until the database is updated.");
    }
  }

  function logAgain() {
    const ids = new Set(sets.map((s) => s.set.id));
    changeLogs((current) => Object.fromEntries(Object.entries(current).filter(([id]) => !ids.has(id))));
    setNotice("");
    setSummary(null);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-7 gap-1">
        {DAY_LABELS.map((label, index) => {
          const all = daySets(days.find((d) => d.day_index === index));
          const active = index === dayIndex;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setDayIndex(index);
                setAdding(false);
                setNotice("");
              }}
              className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl px-1.5 py-2.5 text-xs font-medium ${
                active ? "bg-panel text-fg" : "text-muted hover:text-fg"
              }`}
            >
              {label}
              <Progress value={all.filter((s) => s.log.done).length} total={all.length} />
            </button>
          );
        })}
      </div>

      {!day ? (
        <p className="text-sm text-muted">There&apos;s no plan for this day yet.</p>
      ) : (
        <>
          <section className="rounded-2xl bg-panel p-5">
            <div className="flex items-center justify-between gap-3">
              <select
                aria-label="Workout for this day"
                value={split}
                onChange={(e) => actions.setSplit(day, e.target.value)}
                className="-ml-1 min-w-0 cursor-pointer bg-panel text-2xl font-bold tracking-tight text-fg outline-none"
              >
                {!split && <option value="">{day.title || "Choose workout"}</option>}
                {SPLITS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <span className="shrink-0 text-sm text-muted tabular-nums-ui">
                {done.length} of {sets.length} sets
              </span>
            </div>
            <div className="mt-4">
              <Progress value={done.length} total={sets.length} />
            </div>
            {done.length > 0 && (
              <p className="mt-3 text-sm text-muted tabular-nums-ui">
                {volume.toLocaleString()} kg lifted
                {better > 0 && (
                  <span className="font-medium text-accent">
                    {" "}· {better} {better === 1 ? "set" : "sets"} better than last time
                  </span>
                )}
              </p>
            )}
          </section>

          <datalist id={EXERCISE_LIST_ID}>
            {exercises.map((e) => (
              <option key={e.id} value={e.name} />
            ))}
          </datalist>

          {day.routine_slots.map((slot) => {
            const name = exercises.find((e) => e.id === slot.exercise_id)?.name ?? "";
            return (
              <section key={slot.id} aria-label={name} className="rounded-2xl bg-panel px-4 pb-2 pt-4 sm:px-5">
                <div className="flex items-center gap-2">
                  <ExerciseNameInput
                    key={name}
                    name={name}
                    listId={EXERCISE_LIST_ID}
                    onSubmit={(next) => actions.changeExercise(slot, next)}
                    className="w-full min-w-0 rounded-lg bg-transparent py-1 text-lg font-semibold text-fg outline-none focus:bg-field focus:px-2"
                  />
                  {coached && (
                    <button
                      type="button"
                      aria-label={`Tell your coach about ${name}`}
                      aria-expanded={writing === slot.id}
                      onClick={() => setWriting(writing === slot.id ? "" : slot.id)}
                      className="-mr-2 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center text-muted hover:text-fg"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5c-1.3 0-2.5-.3-3.5-.9L4 20l1.6-4.5A7.5 7.5 0 1 1 20 11.5Z" />
                      </svg>
                    </button>
                  )}
                </div>
                <CoachNote slot={slot} name={name} actions={actions} open={writing === slot.id} onClose={() => setWriting("")} />
                <div aria-hidden="true" className={`${SET_GRID} mt-3 text-center text-[11px] font-medium text-muted`}>
                  <span>Set</span>
                  <span>Kg</span>
                  <span>Reps</span>
                  <span>RIR</span>
                  <span>Done</span>
                </div>
                <ul className="divide-y divide-line">
                  {sets
                    .filter((s) => s.slot.id === slot.id)
                    .map(({ set, log, prev: last }) => (
                      <SetRow
                        key={set.id}
                        set={set}
                        log={log}
                        prev={last}
                        nudge={swipeHint && set.id === sets[0].set.id}
                        active={set.id === activeId}
                        hint={!done.length}
                        onLog={(patch) => {
                          setTouched(set.id);
                          changeLogs((current) => ({
                            ...current,
                            [set.id]: { ...EMPTY_LOG, ...current[set.id], ...patch },
                          }));
                        }}
                        onDone={onSetDone}
                        onUpdateSet={(patch) => actions.updateSet(set.id, patch)}
                        onDelete={() => remove(slot, set.id, actions.deleteSet)}
                      />
                    ))}
                </ul>
                {swipeHint && slot.id === sets[0]?.slot.id && (
                  <p className="pb-3 text-center text-xs text-muted">← Swipe a set left to delete it</p>
                )}
                <div className="flex gap-5 border-t border-line pt-1 text-sm font-medium">
                  <button type="button" onClick={() => actions.addSet(slot, "WK")} className="cursor-pointer py-3 text-fg">
                    + Set
                  </button>
                  <button type="button" onClick={() => actions.addSet(slot, "D")} className="cursor-pointer py-3 text-accent">
                    + Drop set
                  </button>
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${name}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`How to do ${name}, on YouTube`}
                    className="ml-auto py-3 font-normal text-muted hover:text-fg"
                  >
                    How to
                  </a>
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => {
                      if (window.confirm(`Remove ${name || "this exercise"} from this day?`)) actions.deleteExercise(slot);
                    }}
                    className="cursor-pointer py-3 font-normal text-muted hover:text-rose-300"
                  >
                    Remove
                  </button>
                </div>
              </section>
            );
          })}

          {adding ? (
            <ExerciseNameInput
              name=""
              listId={EXERCISE_LIST_ID}
              autoFocus
              onSubmit={(name) => {
                setAdding(false);
                actions.addExercise(day, name);
              }}
              onCancel={() => setAdding(false)}
              className="w-full rounded-2xl bg-panel px-5 py-4 text-base font-semibold text-fg outline-none ring-1 ring-accent"
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="cursor-pointer rounded-2xl border border-dashed border-line py-4 text-sm font-medium text-muted hover:text-fg"
            >
              + Add exercise
            </button>
          )}

          {lastSaved && !unsaved.length ? (
            <WorkoutSummary
              savedAt={lastSaved}
              sets={done.length}
              volume={volume}
              bests={summary?.dayId === day.id ? summary.bests : []}
              streak={summary?.dayId === day.id ? summary.streak : 0}
              onAgain={logAgain}
            />
          ) : sets.length > 0 && (
            <button
              type="button"
              onClick={() => void finish()}
              disabled={!unsaved.length || saving}
              className="cursor-pointer rounded-xl bg-accent px-5 py-4 text-base font-semibold text-ink hover:brightness-110 disabled:cursor-default disabled:bg-panel disabled:text-muted"
            >
              {saving ? "Saving..." : unsaved.length ? "Finish workout" : "Tick a set to get started"}
            </button>
          )}
          {notice && <p role="status" className="-mt-2 text-center text-sm text-muted">{notice}</p>}
        </>
      )}
      {canUndo && (
        <div role="status" className="fixed bottom-20 right-4 z-40 flex items-center gap-1 rounded-full border border-line bg-field pl-4 text-sm shadow-xl sm:bottom-6">
          Set deleted
          <button type="button" onClick={undo} className="cursor-pointer px-3 py-2.5 font-semibold text-accent">Undo</button>
        </div>
      )}
      {days.length > 0 && (
        <Programs isNew={days.reduce((n, d) => n + d.routine_slots.length, 0) <= 1} onPick={actions.applyProgram} />
      )}
    </div>
  );
}

function Progress({ value, total }: { value: number; total: number }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-field">
      <span
        className="block h-full rounded-full bg-accent transition-all duration-500"
        style={{ width: `${total ? Math.round((value / total) * 100) : 0}%` }}
      />
    </span>
  );
}
