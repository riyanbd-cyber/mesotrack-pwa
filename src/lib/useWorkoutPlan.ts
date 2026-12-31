import { useCallback, useEffect, useState } from "react";
import type { Exercise, PrescribedSet, RoutineSlot, Schedule, ScheduleDay, SetType } from "@/lib/workoutLog";

export type WorkoutPayload = Record<string, unknown> & { action: string };

export type PlanActions = {
  setSplit: (day: ScheduleDay, split: string) => void;
  addExercise: (day: ScheduleDay, name: string) => void;
  changeExercise: (slot: RoutineSlot, name: string) => void;
  deleteExercise: (slot: RoutineSlot) => void;
  addSet: (slot: RoutineSlot, type: SetType) => void;
  updateSet: (setId: string, patch: Partial<PrescribedSet>) => void;
  deleteSet: (slot: RoutineSlot, setId: string) => Promise<boolean>;
  applyProgram: (programId: string) => Promise<boolean>;
  /** A coach's saved plan. */
  applyTemplate: (templateId: string) => Promise<boolean>;
  saveTip: (slot: RoutineSlot, tip: string, video: string) => Promise<boolean>;
  saveClientNote: (slot: RoutineSlot, note: string) => Promise<boolean>;
  readClientNote: (slot: RoutineSlot) => Promise<boolean>;
};

export const postWorkout = (payload: WorkoutPayload) =>
  fetch("/api/workout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

function sortSchedule(schedule: Schedule): Schedule {
  return {
    ...schedule,
    schedule_days: [...(schedule.schedule_days ?? [])]
      .sort((a, b) => a.day_index - b.day_index)
      .map((day) => ({
        ...day,
        routine_slots: [...(day.routine_slots ?? [])]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((slot) => ({
            ...slot,
            prescribed_sets: [...(slot.prescribed_sets ?? [])].sort((a, b) => a.set_number - b.set_number),
          })),
      })),
  };
}

/** The weekly plan and everything that changes it. Pass a client's id to work on their plan as their coach. */
export function useWorkoutPlan(clientId?: string) {
  const [plan, setPlan] = useState<{ exercises: Exercise[]; days: ScheduleDay[]; coached: boolean } | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/workout${clientId ? `?client=${clientId}` : ""}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      const schedules: Schedule[] = data.schedules ?? [];
      const active = schedules.find((s) => s.is_active) ?? schedules[0];
      setPlan({ exercises: data.exercises ?? [], days: active ? sortSchedule(active).schedule_days : [], coached: Boolean(data.coached) });
      setError("");
    } catch {
      setError("Couldn't load the workout plan. Check your connection and try again.");
    }
  }, [clientId]);

  useEffect(() => {
    // Only touches state after a network response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  /** Sends a plan change, then reloads the plan. Returns the response body, or null if it failed. */
  async function change(payload: WorkoutPayload): Promise<{ id?: string } | null> {
    setPending((n) => n + 1);
    try {
      const res = await postWorkout(payload);
      if (!res.ok) throw new Error();
      const body = await res.json();
      await load();
      return body;
    } catch {
      setError("That change didn't save. Check your connection and try again.");
      return null;
    } finally {
      setPending((n) => n - 1);
    }
  }

  /** Finds an exercise by name, or creates it. Never renames one that other days use. */
  async function exerciseId(name: string, like?: RoutineSlot): Promise<string | undefined> {
    const exercises = plan?.exercises ?? [];
    const known = exercises.find((e) => e.name.toLowerCase() === name.toLowerCase());
    if (known) return known.id;
    const similar = exercises.find((e) => e.id === like?.exercise_id) ?? exercises[0];
    const created = await change({
      action: "create_exercise",
      name,
      muscleGroup: similar?.muscle_group ?? "Chest",
      clientId,
    });
    return created?.id;
  }

  const actions: PlanActions = {
    setSplit(day, split) {
      const rest = split === "Rest & Recovery";
      void change({
        action: "update_day_label",
        dayId: day.id,
        title: rest ? split : `Day ${day.day_index + 1} — ${split}`,
        dayType: rest ? "rest" : split === "Deload" ? "deload" : "workout",
      });
    },
    async addExercise(day, name) {
      const id = await exerciseId(name);
      if (id) {
        const sortOrder = Math.max(-1, ...day.routine_slots.map((s) => s.sort_order)) + 1;
        await change({ action: "add_slot", dayId: day.id, exerciseId: id, sortOrder });
      }
    },
    async changeExercise(slot, name) {
      const id = await exerciseId(name, slot);
      if (id) await change({ action: "swap_exercise", slotId: slot.id, exerciseId: id });
    },
    deleteExercise: (slot) => void change({ action: "delete_slot", slotId: slot.id }),
    addSet(slot, setType) {
      const setNumber = Math.max(0, ...slot.prescribed_sets.map((s) => s.set_number)) + 1;
      void change({ action: "add_set", slotId: slot.id, setNumber, setType });
    },
    updateSet: (setId, patch) => void change({ action: "update_set", setId, patch }),
    deleteSet: async (slot, setId) => Boolean(await change({ action: "delete_set", slotId: slot.id, setId })),
    applyProgram: async (programId) => Boolean(await change({ action: "apply_program", programId, clientId })),
    applyTemplate: async (templateId) => Boolean(await change({ action: "apply_template", templateId, clientId })),
    saveTip: async (slot, tip, video) => Boolean(await change({ action: "slot_tip", slotId: slot.id, tip, video })),
    saveClientNote: async (slot, note) => Boolean(await change({ action: "client_note", slotId: slot.id, note })),
    readClientNote: async (slot) => Boolean(await change({ action: "read_client_note", slotId: slot.id })),
  };

  return { plan, error, load, actions, saving: pending > 0 };
}
