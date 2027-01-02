import { useCallback, useEffect } from "react";
import { getMyCoachLink, getUserId } from "@/lib/coach";
import { dayOf, dietPlan } from "@/lib/dietDay";
import { dayFits, setDietValue, type DietSnapshot } from "@/lib/dietStore";
import { deleteOldFoodPhotos, listFoodRequests, seeFoodAnswers, withRequest, type FoodRequest } from "@/lib/foodRequests";
import { useLoad } from "@/lib/useLoad";

const LOOK_AGAIN_MS = 45_000;

/** Runs while the page is on screen: on coming back to it, and now and then. */
export function useLookAgain(look: () => void, on: boolean) {
  useEffect(() => {
    if (!on) return;
    const go = () => document.visibilityState === "visible" && look();
    document.addEventListener("visibilitychange", go);
    const timer = setInterval(go, LOOK_AGAIN_MS);
    return () => {
      document.removeEventListener("visibilitychange", go);
      clearInterval(timer);
    };
  }, [look, on]);
}

export type AskCoach = { name: string; linkId: string; requests: FoodRequest[]; reload: () => Promise<void> };

/** A client's food requests. Works the coach's answers into their diet as they come in. */
export function useFoodRequests(coachName: string | null, { phase, sync, data }: DietSnapshot): AskCoach | null {
  const load = useCallback(async () => {
    const uid = coachName === null ? null : await getUserId();
    const link = uid ? await getMyCoachLink(uid) : null;
    if (link?.status !== "active") return null;
    const requests = await listFoodRequests(link.id);
    return requests && { linkId: link.id, requests };
  }, [coachName]);
  const { data: found, reload } = useLoad(load);
  useLookAgain(useCallback(() => void reload(), [reload]), coachName !== null);

  useEffect(() => {
    if (coachName !== null) deleteOldFoodPhotos().catch(() => {});
  }, [coachName]);

  useEffect(() => {
    // Only on top of what the account has, or an old copy on this device could undo newer changes.
    if (!found || phase !== "ready" || sync !== "saved") return;
    const diet = dietPlan(data);
    if (!diet) return;
    const days = new Map<`day:${number}:${number}`, FoodRequest[]>();
    for (const r of [...found.requests].reverse()) {
      const key = `day:${r.week}:${r.day}` as const;
      days.set(key, [...(days.get(key) ?? []), r]);
    }
    for (const [key, requests] of days) {
      const before = dayOf(data, requests[0].week, requests[0].day);
      const after = requests.reduce((day, r) => withRequest(diet.plan, day, r), before);
      if (after !== before && dayFits(after)) setDietValue(key, after);
    }
    if (found.requests.some((r) => r.status !== "waiting" && !r.seen_at)) seeFoodAnswers().catch(() => {});
  }, [found, phase, sync, data]);

  return found && coachName !== null ? { name: coachName, ...found, reload } : null;
}
