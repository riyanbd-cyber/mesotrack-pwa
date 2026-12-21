"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface SavedDietProfile {
  sex?: "male" | "female";
  age?: number;
  feet?: number;
  inches?: number;
  weightKg?: number;
  activity?: number;
  waistIn?: number;
  neckIn?: number;
  hipIn?: number;
  goal?: "cut" | "maintain" | "bulk";
}

const DIET_KEY = "mesotrack_diet_plan_v1";
const PREV_KEY = "mesotrack_prev_sets_v1";

export default function AppHubPage() {
  const [dietProfile, setDietProfile] = useState<SavedDietProfile | null>(null);
  const [prevSlotCount, setPrevSlotCount] = useState<number>(0);

  useEffect(() => {
    try {
      const rawDiet = localStorage.getItem(DIET_KEY);
      if (rawDiet) {
        setDietProfile(JSON.parse(rawDiet) as SavedDietProfile);
      }
    } catch {}

    try {
      const rawPrev = localStorage.getItem(PREV_KEY);
      if (rawPrev) {
        const parsed = JSON.parse(rawPrev) as Record<string, unknown>;
        setPrevSlotCount(Object.keys(parsed).length);
      }
    } catch {}
  }, []);

  const computedMacros = (() => {
    if (!dietProfile?.weightKg) return null;
    const weightKg = dietProfile.weightKg;
    const heightIn = Math.max(48, (dietProfile.feet ?? 5) * 12 + (dietProfile.inches ?? 7));
    const heightCm = heightIn * 2.54;
    const age = dietProfile.age ?? 29;
    const sex = dietProfile.sex ?? "male";
    const activity = dietProfile.activity ?? 1.725;
    const goal = dietProfile.goal ?? "cut";

    const bmr =
      sex === "male"
        ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
        : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
    const tdee = Math.round(bmr * activity);
    const delta = goal === "cut" ? -450 : goal === "bulk" ? 250 : 0;
    const calories = Math.max(1300, tdee + delta);
    const protein = Math.round(weightKg * (goal === "cut" ? 2.0 : 1.8));
    const goalLabel = goal === "cut" ? "Cut / Prep" : goal === "bulk" ? "Lean Bulk" : "Maintain";

    return { calories, protein, goalLabel, weightKg };
  })();

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#090b0e] text-[#F3F5F8] px-4 py-8 sm:px-8">
      {/* Ambient obsidian-emerald spotlight */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[780px] -translate-x-1/2 rounded-full bg-emerald-500/12 blur-[130px]" />

      <div className="relative mx-auto flex max-w-5xl flex-col gap-7">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-widest text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                WNBF Command Hub
              </span>
              <span className="text-xs text-[#9AA4B2]">6-Day Hypertrophy &amp; Fuel</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              MesoTrack Hub
            </h1>
            <p className="text-xs sm:text-sm text-[#9AA4B2] tabular-nums-ui">
              riyan.bd@gmail.com · Built for iron discipline, overload math &amp; real-world macros
            </p>
          </div>

          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-[#C6CED8] transition hover:border-white/30 hover:text-white cursor-pointer"
            >
              Sign Out
            </button>
          </form>
        </header>

        {/* Hero Statement + Live Telemetry */}
        <section className="relative overflow-hidden rounded-3xl border border-emerald-400/25 bg-gradient-to-br from-[#121821] via-[#0d1117] to-[#090b0e] p-6 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">
                Zero Guesswork. Pure Output.
              </p>
              <h2 className="text-2xl sm:text-4xl font-black leading-[1.08] tracking-tight text-white">
                Train like it’s contest week.{" "}
                <span className="bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-200 bg-clip-text text-transparent">
                  Fuel like a pro.
                </span>
              </h2>
              <p className="text-sm text-[#A7B1BE] leading-relaxed">
                Every set, RIR target, rest dock, tape check-in, and weighed Bangladeshi meal in one
                high-speed obsidian cockpit.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/app/workout"
                className="group relative inline-flex items-center gap-2 overflow-hidden rounded-xl border border-emerald-300/45 bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 px-5 py-3 text-sm font-bold text-[#05110B] shadow-[0_0_28px_rgba(16,185,129,0.3)] transition hover:brightness-110 active:scale-[0.98]"
              >
                <span>Start Today’s Lift</span>
                <span className="transition-transform group-hover:translate-x-0.5">⚡</span>
              </Link>
              <Link
                href="/app/diet"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-5 py-3 text-sm font-semibold text-white transition hover:border-emerald-400/50 hover:bg-emerald-500/10"
              >
                <span>Open Diet Wizard</span>
              </Link>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#090b0e]/80 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">Overload Slots</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-400 tabular-nums-ui">
                {prevSlotCount > 0 ? prevSlotCount : "Ready"}
              </p>
              <p className="mt-0.5 text-[11px] text-[#7D8794]">Saved baseline keys</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#090b0e]/80 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">Fuel Target</p>
              <p className="mt-1 text-2xl font-extrabold text-white tabular-nums-ui">
                {computedMacros ? `${computedMacros.calories}` : "Setup"}
              </p>
              <p className="mt-0.5 text-[11px] text-[#7D8794]">
                {computedMacros ? `${computedMacros.goalLabel} kcal/day` : "Run 4-step wizard"}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#090b0e]/80 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">Protein Anchor</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-300 tabular-nums-ui">
                {computedMacros ? `${computedMacros.protein}g` : "1.8–2.2g/kg"}
              </p>
              <p className="mt-0.5 text-[11px] text-[#7D8794]">Tissue protection floor</p>
            </div>
            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] p-4">
              <p className="text-[11px] uppercase tracking-wider text-amber-300">Check-In Rule</p>
              <p className="mt-1 text-lg font-extrabold text-amber-200 tabular-nums-ui">
                Fasted AM
              </p>
              <p className="mt-0.5 text-[11px] text-amber-200/75">Scale + navel tape (in)</p>
            </div>
          </div>
        </section>

        {/* Primary Portal Cards */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Link
            href="/app/workout"
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#11151B] p-6 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400/55 hover:shadow-[0_16px_48px_rgba(16,185,129,0.14)]"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Hypertrophy Engine
                </span>
                <span className="text-lg text-[#9AA4B2] transition group-hover:translate-x-1 group-hover:text-emerald-300">
                  →
                </span>
              </div>
              <h3 className="text-2xl font-bold text-white">Workout Tracker</h3>
              <p className="text-sm text-[#9AA4B2] leading-relaxed">
                7-day split, tap-to-fill <span className="text-emerald-300 font-medium">Next:</span>{" "}
                overload pills, auto-starting rest dock, RIR targets, and an energetic session
                finish CTA.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-semibold text-emerald-300">
              <span>Enter Iron Deck</span>
              <span className="tabular-nums-ui text-[#9AA4B2]">Prev · Next · Timer</span>
            </div>
          </Link>

          <Link
            href="/app/diet"
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#11151B] p-6 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400/55 hover:shadow-[0_16px_48px_rgba(16,185,129,0.14)]"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  BD Nutrition Wizard
                </span>
                <span className="text-lg text-[#9AA4B2] transition group-hover:translate-x-1 group-hover:text-emerald-300">
                  →
                </span>
              </div>
              <h3 className="text-2xl font-bold text-white">Diet &amp; Macros</h3>
              <p className="text-sm text-[#9AA4B2] leading-relaxed">
                Step-by-step <span className="text-white font-medium">ft/in</span> &amp; US Navy
                tape body-fat setup, BMR/TDEE, goal calibration, and starter Bangladeshi meal
                charts.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-semibold text-emerald-300">
              <span>{dietProfile ? "Update Saved Plan" : "Start 4-Step Setup"}</span>
              <span className="tabular-nums-ui text-[#9AA4B2]">LBM · BF% · Staples</span>
            </div>
          </Link>
        </section>

        {/* Bottom Standards Strip */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#11151B]/75 p-4">
            <p className="text-xs font-bold text-white">Double Progression</p>
            <p className="mt-1 text-xs text-[#9AA4B2]">
              Earn weight jumps inside your RIR window instead of ego-lifting sloppy reps.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#11151B]/75 p-4">
            <p className="text-xs font-bold text-white">Local Staple Precision</p>
            <p className="mt-1 text-xs text-[#9AA4B2]">
              Chicken breast, cooked rice, dal, eggs, oats, and measured oil—zero guesswork.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#11151B]/75 p-4">
            <p className="text-xs font-bold text-white">Honest Check-Ins</p>
            <p className="mt-1 text-xs text-[#9AA4B2]">
              Fasted morning weight + relaxed navel waist trends beat daily scale panic.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
