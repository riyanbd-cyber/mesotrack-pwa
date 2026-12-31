import { check } from "@/lib/coach";
import type { PlanMeal } from "@/lib/dietPlanEngine";
import { createClient } from "@/lib/supabase/client";
import { setType, type Exercise, type ScheduleDay, type SetType } from "@/lib/workoutLog";

/** A weekly plan on its own, without whose it is. Day 0 is Sunday; days left out are rest days. */
export type PlanDay = {
  title: string;
  type: ScheduleDay["day_type"];
  exercises: { name: string; muscle: string; tip?: string; video?: string; sets: { type: SetType; min: number; max: number; rir: number | null }[] }[];
};
export type WorkoutTemplate = { days: Record<number, PlanDay> };
export type DietTemplate = { meals: PlanMeal[] };
type DataOf = { workout: WorkoutTemplate; diet: DietTemplate };
export type TemplateKind = keyof DataOf;
export type SavedPlan<K extends TemplateKind = TemplateKind> = { id: string; name: string; data: DataOf[K] };

const db = () => createClient();

export async function listTemplates<K extends TemplateKind>(kind: K): Promise<SavedPlan<K>[]> {
  return check(await db().from("coach_templates").select("id, name, data").eq("kind", kind).order("created_at", { ascending: false }).limit(100));
}
export async function saveTemplate<K extends TemplateKind>(kind: K, name: string, data: DataOf[K]) {
  check(await db().from("coach_templates").insert({ kind, name, data }));
}
export async function deleteTemplate(id: string) {
  check(await db().from("coach_templates").delete().eq("id", id));
}

/** Weights are left out: they belong to the person, not the plan. */
export function toTemplate(days: ScheduleDay[], exercises: Exercise[]): WorkoutTemplate {
  const known = new Map(exercises.map((e) => [e.id, e]));
  return {
    days: Object.fromEntries(days.map((day): [number, PlanDay] => [day.day_index, {
      title: day.title,
      type: day.day_type,
      exercises: day.routine_slots.flatMap((slot) => {
        const exercise = known.get(slot.exercise_id);
        if (!exercise) return [];
        return [{
          name: exercise.name,
          muscle: exercise.muscle_group,
          ...(slot.cue_override ? { tip: slot.cue_override } : {}),
          ...(slot.video_url ? { video: slot.video_url } : {}),
          sets: slot.prescribed_sets.map((s) => ({ type: setType(s), min: s.target_reps_min, max: s.target_reps_max, rir: s.target_rir })),
        }];
      }),
    }])),
  };
}
