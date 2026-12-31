import type { Program } from "@/data/programs";
import type { createClient } from "@/lib/supabase/server";
import type { PlanDay, WorkoutTemplate } from "@/lib/templates";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** A ready-made program in the same shape as a coach's saved plan. */
export function programPlan(program: Program): WorkoutTemplate {
  return {
    days: Object.fromEntries(Object.entries(program.days).map(([index, day]): [string, PlanDay] => [index, {
      title: `Day ${Number(index) + 1} — ${day.split}`,
      type: "workout",
      exercises: day.exercises.map(([name, muscle, count, min, max]) => ({
        name, muscle, sets: Array.from({ length: count }, (_, i) => ({ type: "WK", min, max, rir: i === count - 1 ? 1 : 2 })),
      })),
    }])),
  };
}

/** Swaps a person's weekly plan for another one. The old plan is only removed once the new one is saved. */
export async function applyPlan(supabase: Supabase, owner: string, plan: WorkoutTemplate): Promise<string | null> {
  const { data: schedules, error } = await supabase
    .from("workout_schedules").select("id, is_active")
    .eq("user_id", owner).order("created_at", { ascending: false });
  const schedule = schedules?.find((s) => s.is_active) ?? schedules?.[0];
  if (error || !schedule) return error?.message ?? "No plan found";
  const { data: days, error: dayErr } = await supabase
    .from("schedule_days").select("id, day_index").eq("schedule_id", schedule.id);
  if (dayErr || !days?.length) return dayErr?.message ?? "No days found";

  // Reuse exercises by name; add only the ones that are missing.
  const { data: known, error: exErr } = await supabase.from("exercises").select("id, name, user_id");
  if (exErr) return exErr.message;
  const ids = new Map<string, string>();
  for (const e of known ?? []) {
    if (e.user_id === owner || e.user_id === null) ids.set(e.name.toLowerCase(), e.id);
  }
  const wanted = new Map(Object.values(plan.days).flatMap((d) => d.exercises).map((e) => [e.name, e.muscle]));
  const missing = [...wanted].filter(([name]) => !ids.has(name.toLowerCase()));
  if (missing.length) {
    const { data: created, error: addErr } = await supabase.from("exercises").insert(
      missing.map(([name, muscle_group]) => ({
        user_id: owner, name, muscle_group, equipment: "Custom", default_cue: "Control eccentric, log RIR honestly.",
      }))
    ).select("id, name");
    if (addErr) return addErr.message;
    for (const e of created ?? []) ids.set(e.name.toLowerCase(), e.id);
  }

  const dayIds = days.map((d) => d.id);
  const { data: old, error: oldErr } = await supabase.from("routine_slots").select("id").in("schedule_day_id", dayIds);
  if (oldErr) return oldErr.message;

  const slots = days.flatMap((day) =>
    (plan.days[day.day_index]?.exercises ?? []).map((e, i) => ({
      schedule_day_id: day.id, exercise_id: ids.get(e.name.toLowerCase()), sort_order: i, rest_seconds: 150,
      cue_override: e.tip ?? null, video_url: e.video ?? null,
    }))
  );
  const { data: added, error: slotErr } = await supabase
    .from("routine_slots").insert(slots).select("id, schedule_day_id, sort_order");
  if (slotErr || !added) return slotErr?.message ?? "Couldn't add exercises";

  const undo = async (message: string) => {
    await supabase.from("routine_slots").delete().in("id", added.map((s) => s.id));
    return message;
  };
  const sets = added.flatMap((slot) => {
    const day = days.find((d) => d.id === slot.schedule_day_id)!;
    return plan.days[day.day_index].exercises[slot.sort_order].sets.map((s, i) => ({
      routine_slot_id: slot.id, set_number: i + 1, set_type: s.type,
      target_reps_min: s.min, target_reps_max: s.max, target_rir: s.rir,
    }));
  });
  const { error: setErr } = await supabase.from("prescribed_sets").insert(sets);
  if (setErr) return undo(setErr.message);

  if (old?.length) {
    const { error: delErr } = await supabase.from("routine_slots").delete().in("id", old.map((s) => s.id));
    if (delErr) return undo(delErr.message);
  }
  const titles = await Promise.all(days.map((day) => {
    const next = plan.days[day.day_index];
    return supabase.from("schedule_days").update({
      title: next?.title ?? "Rest & Recovery",
      day_type: next?.type ?? "rest",
    }).eq("id", day.id);
  }));
  return titles.find((t) => t.error)?.error?.message ?? null;
}
