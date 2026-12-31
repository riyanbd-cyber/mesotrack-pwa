"use client";

import { useCallback, useEffect, useRef } from "react";
import { RestTimerControl, type RestTimerHandle } from "@/components/RestTimerControl";
import { WeekSelector, useWeekState } from "@/components/WeekSelector";
import WorkoutDay, { type SaveResult, type WorkoutActions } from "@/components/workout/WorkoutDay";
import SavingNote from "@/components/workout/SavingNote";
import { getBests, getWorkoutDates } from "@/lib/coach";
import { weekStreak } from "@/lib/stats";
import { postWorkout, useWorkoutPlan, type WorkoutPayload } from "@/lib/useWorkoutPlan";
import { readJson, writeJson } from "@/lib/workoutLog";

const QUEUE_KEY = "mesotrack_offline_queue_v1";
// One send at a time, so a queued workout is never saved twice.
let sendingQueue = false;

/** The value, or `fallback` if it fails or takes over 3 seconds. */
async function withLimit<T>(value: Promise<T>, fallback: T): Promise<T> {
  const late = new Promise<T>((resolve) => setTimeout(() => resolve(fallback), 3000));
  return Promise.race([value.catch(() => fallback), navigator.onLine ? late : fallback]);
}

type Queued = WorkoutPayload & { userId?: string };

export default function WorkoutClient({ userId }: { userId: string }) {
  const { weeks, activeWeek, setActiveWeek, addNextWeek, deleteWeek, hydrated } = useWeekState("mesotrack_workout");
  const { plan, error, load, saving, actions: planActions } = useWorkoutPlan();
  const timer = useRef<RestTimerHandle>(null);

  const sendQueued = useCallback(async () => {
    if (sendingQueue) return;
    sendingQueue = true;
    try {
      for (const item of readJson<Queued[]>(QUEUE_KEY, [])) {
        const { userId: owner, ...payload } = item;
        if (owner && owner !== userId) continue;
        const res = await postWorkout(payload as WorkoutPayload);
        if (!res.ok) continue;
        // Read again: another workout may have been queued while this one was sending.
        const sent = JSON.stringify(item);
        const queue = readJson<Queued[]>(QUEUE_KEY, []);
        const index = queue.findIndex((q) => JSON.stringify(q) === sent);
        writeJson(QUEUE_KEY, queue.filter((_, i) => i !== index));
      }
    } catch {
      // Still offline. Tried again on the next "online" event or visit.
    } finally {
      sendingQueue = false;
    }
  }, [userId]);

  useEffect(() => {
    void sendQueued();
    const onOnline = () => void sendQueued();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [sendQueued]);

  const actions: WorkoutActions = {
    ...planActions,
    async save(dayId, sets): Promise<SaveResult> {
      const payload = { action: "save_session", dayId, sets };
      try {
        const res = await postWorkout(payload);
        if (!res.ok) return "failed";
        const body = await res.json();
        return body.dropsSkipped ? "saved-without-drops" : "saved";
      } catch {
        writeJson(QUEUE_KEY, [...readJson<Queued[]>(QUEUE_KEY, []), { ...payload, userId }]);
        return "queued";
      }
    },
    // Extras for the summary. Finishing a workout never waits long for them, or fails because of them.
    bests: (ids) => withLimit(getBests(userId, ids), {}),
    streak: () => withLimit(getWorkoutDates(userId).then((dates) => weekStreak(dates)), 0),
  };

  const storageKey = `mesotrack_workout_log_${userId}_w${activeWeek}`;

  return (
    <main className="mx-auto max-w-2xl px-4 pb-20 pt-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Workout</h1>
        <RestTimerControl ref={timer} />
      </div>
      <SavingNote show={saving} />
      {error && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-4 rounded-xl bg-panel px-4 py-3 text-sm">
          {error}
          <button type="button" onClick={() => void load()} className="shrink-0 cursor-pointer font-semibold text-accent">
            Try again
          </button>
        </div>
      )}
      {plan && hydrated ? (
        <>
          <WeekSelector
            weeks={weeks}
            activeWeek={activeWeek}
            onSelectWeek={setActiveWeek}
            onAddWeek={addNextWeek}
            onDeleteWeek={deleteWeek}
          />
          <WorkoutDay
            key={storageKey}
            storageKey={storageKey}
            prevKey={`mesotrack_workout_prev_${userId}`}
            days={plan.days}
            exercises={plan.exercises}
            coached={plan.coached}
            actions={actions}
            onSetDone={() => timer.current?.start()}
          />
        </>
      ) : (
        !error && <p className="text-sm text-muted">Loading...</p>
      )}
    </main>
  );
}
