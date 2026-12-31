import type { CoachPlan } from "@/lib/dietStore";

const SEEN_KEY = "mesotrack_plan_seen_v1";

/** True until the client has opened their coach's newest plan on this device. */
export function isPlanNew(plan: CoachPlan | null): boolean {
  if (!plan?.sentAt || plan.ended) return false;
  try {
    return localStorage.getItem(SEEN_KEY) !== plan.sentAt;
  } catch {
    return false;
  }
}
export function markPlanSeen(plan: CoachPlan) {
  try {
    localStorage.setItem(SEEN_KEY, plan.sentAt);
  } catch {}
}
