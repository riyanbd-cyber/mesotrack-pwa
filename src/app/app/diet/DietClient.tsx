"use client";

import { useState } from "react";
import Link from "next/link";
import { DailyDietTracker } from "@/components/DailyDietTracker";
import DietLoadState from "@/components/DietLoadState";
import DietSetup from "@/components/DietSetup";
import { WeekSelector } from "@/components/WeekSelector";
import { buildDietPlanSnapshot } from "@/lib/dietPlanEngine";
import { DEFAULT_DIET_PROFILE, computeBodyStats } from "@/lib/dietProfile";
import { deleteDietWeek, getDietValue, setDietValues, useDietStore, type SyncStatus } from "@/lib/dietStore";

const ACTIVE_WEEK_KEY = "mesotrack_diet_active_week_v1";

const SYNC_TEXT: Record<SyncStatus, string> = {
  guest: "Saved on this device only.",
  saving: "Saving...",
  saved: "Saved to your account.",
  device: "Saved on this device. We'll add it to your account when we can connect.",
};

export default function DietClient() {
  const { phase, sync, data } = useDietStore();
  const [chosenWeek, setChosenWeek] = useState<number | null>(null);

  if (phase !== "ready") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="mb-4 text-2xl font-bold tracking-tight">Diet</h1>
        <DietLoadState phase={phase} />
      </main>
    );
  }

  const stored = getDietValue(data, "profile");
  if (!stored) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="text-2xl font-bold tracking-tight">Set up your diet</h1>
        <p className="mb-6 mt-1 text-sm text-muted">Do this once and we&apos;ll build your daily meals.</p>
        <DietSetup initial={DEFAULT_DIET_PROFILE} />
      </main>
    );
  }

  const weeks = getDietValue(data, "weeks") ?? [1];
  const wanted = chosenWeek ?? Number(localStorage.getItem(ACTIVE_WEEK_KEY));
  const week = weeks.includes(wanted) ? wanted : weeks[weeks.length - 1];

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

  const stats = computeBodyStats({ ...DEFAULT_DIET_PROFILE, ...stored });
  const plan = buildDietPlanSnapshot(week, "raw", {
    kcal: stats.calories,
    p: stats.protein,
    c: stats.carbs,
    f: stats.fat,
  });

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Diet</h1>
        <Link href="/app/profile/body" className="text-sm text-muted hover:text-fg">Edit goal</Link>
      </div>
      <WeekSelector
        weeks={weeks}
        activeWeek={week}
        onSelectWeek={selectWeek}
        onAddWeek={addWeek}
        onDeleteWeek={(wk) => deleteDietWeek(wk, weeks.filter((w) => w !== wk))}
      />
      <DailyDietTracker week={week} plan={plan} waterL={stats.waterL} data={data} />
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
