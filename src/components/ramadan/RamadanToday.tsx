"use client";

import Link from "next/link";
import RamadanEvening, { type EveningWorkout } from "@/components/ramadan/RamadanEvening";
import RamadanHero from "@/components/ramadan/RamadanHero";
import RamadanWater from "@/components/ramadan/RamadanWater";
import { CARD } from "@/components/ui";
import { dietPlan } from "@/lib/dietDay";
import { setDietValue, type DietSnapshot } from "@/lib/dietStore";
import { DEFAULT_RAMADAN, START_DATES, ramadanView, type RamadanSettings } from "@/lib/ramadan";

/** What Today opens with on a fasting day. */
export default function RamadanToday({ settings, now, data, workout }: {
  settings: RamadanSettings;
  now: number;
  data: DietSnapshot["data"];
  workout: EveningWorkout;
}) {
  const view = ramadanView(settings, now);
  if (view.phase === "before" || view.phase === "over") return null;
  return (
    <>
      <RamadanHero settings={settings} />
      <RamadanEvening
        settings={settings} evening={view.evening} now={now} data={data} workout={workout}
        title={view.phase === "fast" ? "This evening" : "Tonight"}
      />
      <RamadanWater settings={settings} evening={view.evening} litres={Number(dietPlan(data, now)?.stats.waterL)} />
      {/* Ramadan has 29 or 30 days, and only the moon decides. */}
      {view.phase === "night" && view.fast === 30 && (
        <section className={`${CARD} flex items-center justify-between gap-4`}>
          <p className="text-sm">Has the Eid moon been seen?</p>
          <button type="button" onClick={() => setDietValue("ramadan", { ...settings, eid: true })} className="shrink-0 cursor-pointer py-1 text-sm font-semibold text-accent">Yes, it&apos;s Eid</button>
        </section>
      )}
      <Link href="/app/ramadan" className="self-center py-1 text-sm font-medium text-muted hover:text-fg">Timetable and settings</Link>
    </>
  );
}

/** Before Ramadan, or during it for people who haven't turned it on. */
export function RamadanInvite({ settings, now }: { settings: RamadanSettings | null; now: number }) {
  const view = ramadanView(settings ?? DEFAULT_RAMADAN, now);
  if (view.phase === "over" || (view.phase === "before" && view.days > 45)) return null;
  // Once someone has chosen, only the last week is worth a reminder.
  if (settings && !(settings.on && view.phase === "before" && view.days <= 7)) return null;
  const moonMayComeEarly = settings?.start === START_DATES[1] && view.phase === "before" && view.days <= 2;
  return (
    <section aria-label="Ramadan" data-theme="dark" className="flex items-center gap-2 rounded-2xl pr-2 text-fg" style={{ background: "linear-gradient(100deg, #2a1019, #6f2339)" }}>
      <Link href="/app/ramadan" className="flex min-w-0 flex-1 items-center gap-4 py-4 pl-5">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7 shrink-0" fill="#f2c14e"><path d="M15 2.5a9.8 9.8 0 1 0 6.5 15.4A8.3 8.3 0 0 1 15 2.5Z" /></svg>
        <span>
          <span className="block text-base font-semibold">
            {view.phase === "before" ? `Ramadan is ${view.days === 1 ? "tomorrow" : `in ${view.days} days`}` : "Ramadan Mubarak"}
          </span>
          <span className="mt-0.5 block text-sm text-fg/85">
            {settings ? (moonMayComeEarly ? "Moon seen early? Change your first fast here." : "You're all set. See your timetable.") : "Meals, training and water, timed around iftar and sehri."}
          </span>
        </span>
      </Link>
      {!settings && (
        <button type="button" aria-label="Hide Ramadan mode" onClick={() => setDietValue("ramadan", DEFAULT_RAMADAN)} className="h-11 w-11 shrink-0 cursor-pointer text-xl text-fg/80">×</button>
      )}
    </section>
  );
}
