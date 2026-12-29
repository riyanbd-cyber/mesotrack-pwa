import type { DietGoal } from "@/lib/nutritionTargets";

/** The welcome questions, and the ready-made program their answers lead to. */
export type Experience = "new" | "some" | "lots";
export type Answers = { goal?: DietGoal; days?: 3 | 4 | 6; experience?: Experience };

export function suggestProgram({ days, experience }: Answers): string {
  if (experience === "new" || days === 3) return "full-body";
  return days === 6 && experience === "lots" ? "push-pull-legs" : "upper-lower";
}

const GOAL_KEY = "mesotrack_goal";

/** Remembered so the Diet page starts with the same goal. Browser only. */
export function saveGoal(goal: DietGoal) {
  try {
    localStorage.setItem(GOAL_KEY, goal);
  } catch {}
}
export function readGoal(): DietGoal | null {
  const goal = localStorage.getItem(GOAL_KEY);
  return goal === "cut" || goal === "maintain" || goal === "bulk" ? goal : null;
}
