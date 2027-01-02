"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DailyDietTracker } from "@/components/DailyDietTracker";
import DietLoadState from "@/components/DietLoadState";
import DietSetup from "@/components/DietSetup";
import { WeekSelector } from "@/components/WeekSelector";
import { ACTIVE_WEEK_KEY, activeDietWeek, dietPlan } from "@/lib/dietDay";
import { DEFAULT_DIET_PROFILE } from "@/lib/dietProfile";
import { markPlanSeen } from "@/lib/planNews";
import { useFoodRequests } from "@/lib/useFoodRequests";
import { readGoal } from "@/lib/starter";
import { deleteDietWeek, getDietValue, setDietValue, setDietValues, useDietStore, type CoachPlan, type SyncStatus } from "@/lib/dietStore";

const SYNC_TEXT: Record<SyncStatus, string> = {
  guest: "Saved on this device only.",
  saving: "Saving...",
  saved: "Saved to your account.",
  device: "Saved on this device. We'll add it to your account when we can connect.",
};

export default function DietClient() {
  const { phase, sync, data } = useDietStore();
  const coach = getDietValue(data, "plan");
  const coached = Boolean(coach && !coach.ended);
  const ask = useFoodRequests(coached ? coach!.coachName : null, { phase, sync, data });
  const [chosenWeek, setChosenWeek] = useState<number | null>(null);

  if (phase !== "ready") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="mb-4 text-2xl font-bold tracking-tight">Diet</h1>
        <DietLoadState phase={phase} />
      </main>
    );
  }

  const { weeks, week } = activeDietWeek(data, chosenWeek);
  const diet = dietPlan(data);
  if (!diet) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="text-2xl font-bold tracking-tight">Set up your diet</h1>
        <p className="mb-6 mt-1 text-sm text-muted">Do this once and we&apos;ll build your daily meals.</p>
        <DietSetup initial={{ ...DEFAULT_DIET_PROFILE, goal: readGoal() ?? DEFAULT_DIET_PROFILE.goal }} />
      </main>
    );
  }

  function selectWeek(next: number) {
    setChosenWeek(next);
    try {
      localStorage.setItem(ACTIVE_WEEK_KEY, String(next));
    } catch {}
  }

  function addWeek() {
    const next = Math.max(...weeks) + 1;
    setDietValues({ weeks: [...weeks, next] });
    selectWeek(next);
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Diet</h1>
        <Link href="/app/profile/body" className="text-sm text-muted hover:text-fg">{diet.locked ? "My details" : "Change target"}</Link>
      </div>
      {diet.coach && <CoachPlanNote plan={diet.coach} asks={Boolean(ask)} />}
      {diet.ramadan && (
        <Link href="/app/ramadan" className="mb-4 flex items-center justify-between gap-4 rounded-2xl bg-panel px-5 py-4 text-sm">
          <span><span className="font-semibold">Ramadan meals</span><span className="mt-0.5 block text-xs text-muted">Each day has its sehri, iftar and dinner.</span></span>
          <span aria-hidden="true" className="text-muted">›</span>
        </Link>
      )}
      <WeekSelector
        weeks={weeks}
        activeWeek={week}
        onSelectWeek={selectWeek}
        onAddWeek={addWeek}
        onDeleteWeek={(wk) => deleteDietWeek(wk, weeks.filter((w) => w !== wk))}
      />
      <DailyDietTracker week={week} weeks={weeks} plan={diet.plan} locked={diet.locked} coached={coached} ask={ask} waterL={diet.stats.waterL} data={data} />
      <p role="status" className="mt-4 text-xs text-muted">
        {SYNC_TEXT[sync]}
        {sync === "guest" && (
          <>
            {" "}
            <Link href="/auth?mode=login" className="font-medium text-fg">Sign in to keep it everywhere</Link>
          </>
        )}
      </p>
    </main>
  );
}

/** Who wrote the plan, what they said about it, and whether it can be changed. */
function CoachPlanNote({ plan, asks }: { plan: CoachPlan; asks: boolean }) {
  useEffect(() => markPlanSeen(plan), [plan]);
  return (
    <section aria-label="Your coach's plan" className="mb-4 rounded-2xl bg-panel px-5 py-4 text-sm">
      <p className="font-semibold">Plan from {plan.coachName}</p>
      {plan.note && <p className="mt-1 whitespace-pre-wrap">{plan.note}</p>}
      <p className="mt-1 text-xs text-muted">
        {plan.locked
          ? `Only your coach can change these foods. ${asks ? "Want something else? Ask below. If you can't wait, eat it and say so." : "If you ate something else, add it under Other food."}`
          : "You can swap foods and change your target."}
        {plan.ended && (
          <>
            {" "}
            <button
              type="button"
              onClick={() => window.confirm(`Remove ${plan.coachName}'s plan and use the app's meals instead?`) && setDietValue("plan", null)}
              className="cursor-pointer font-medium text-fg"
            >
              Use the app&apos;s meals instead
            </button>
          </>
        )}
      </p>
    </section>
  );
}
