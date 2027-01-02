import { useCallback, useEffect } from "react";
import { dietDayOf, listCheatMeals, todayHere, withCheatMeal, type CheatMeal } from "@/lib/cheatMeals";
import { getMyCoachLink, getUserId } from "@/lib/coach";
import { dayOf, dietPlan } from "@/lib/dietDay";
import { dayFits, setDietValue, type DietDay, type DietSnapshot } from "@/lib/dietStore";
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

export type CheatMeals = { name: string; cheats: CheatMeal[]; requests: FoodRequest[]; reload: () => Promise<void> };

/** A client's cheat meals. Works what they sent and the coach's answers into their diet as they come in. */
export function useFoodRequests(coachName: string | null, { phase, sync, data }: DietSnapshot): CheatMeals | null {
  const load = useCallback(async () => {
    const uid = coachName === null ? null : await getUserId();
    const link = uid ? await getMyCoachLink(uid) : null;
    if (link?.status !== "active") return null;
    const [requests, cheats] = await Promise.all([listFoodRequests(link.id), listCheatMeals(link.id)]);
    return requests && { cheats, requests };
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
    const days = new Map<`day:${number}:${number}`, { before: DietDay; after: DietDay }>();
    const change = (week: number, day: number, step: (day: DietDay) => DietDay) => {
      const key = `day:${week}:${day}` as const;
      const { before, after } = days.get(key) ?? { before: dayOf(data, week, day), after: dayOf(data, week, day) };
      days.set(key, { before, after: step(after) });
    };
    // Portions the coach set ahead start on the day itself. First those of meals that were taken back.
    const today = todayHere();
    for (const m of found.cheats.filter((c) => c.on_date === today).sort((a, b) => Number(!a.cancelled_at) - Number(!b.cancelled_at))) {
      const { week, day } = dietDayOf(data, today);
      change(week, day, (d) => withCheatMeal(d, m));
    }
    for (const r of [...found.requests].reverse()) change(r.week, r.day, (d) => withRequest(diet.plan, d, r));
    for (const [key, { before, after }] of days) if (after !== before && dayFits(after)) setDietValue(key, after);
    if (found.requests.some((r) => r.status !== "waiting" && !r.seen_at)) seeFoodAnswers().catch(() => {});
  }, [found, phase, sync, data]);

  return found && coachName !== null ? { name: coachName, ...found, reload } : null;
}
