"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import Link from "next/link";
import { syncCheckInToCloud } from "@/lib/mesotrackSync";
import { HireCoachCard } from "@/components/HireCoachCard";
import { MesocycleChapterTimeline, MuscleMapHeatOverlay, PlateBarLoaderVisualizer, RhythmAdaptationCard, SacredCalmBanner, useCalmMode } from "@/components/MesoCraftModules";

type Goal = "cut" | "maintain" | "bulk";
type PrepMode = "prep" | "bulk" | "peak";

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
  goal?: Goal;
}

interface CheckInEntry {
  date: string;
  weightKg: number;
  waistIn: number;
}

interface LastSessionProof {
  savedAt: string;
  dayLabel: string;
  totalSets: number;
  totalVolumeKg: number;
}

const DIET_KEY = "mesotrack_diet_plan_v1";
const PREV_KEY = "mesotrack_prev_sets_v1";
const CHECKINS_KEY = "mesotrack_fasted_checkins_v1";
const PROOF_KEY = "mesotrack_last_session_proof_v1";

const SPLIT_DAYS = [
  { day: "D1", label: "Push A", focus: "Chest · Delts · Triceps", cue: "RIR 1–2 · Slow 3s eccentric" },
  { day: "D2", label: "Pull A", focus: "Back Width · Rear Delts · Curls", cue: "Full stretch · Dead stop" },
  { day: "D3", label: "Legs A", focus: "Quads · Hamstrings · Calves", cue: "Deep knee flexion · Controlled" },
  { day: "D4", label: "Push B", focus: "Incline · Side Delts · Lockout", cue: "Top-set + back-off" },
  { day: "D5", label: "Pull B", focus: "Machine Row · Preacher · Abs", cue: "Lengthened partials on last set" },
  { day: "D6", label: "Legs B", focus: "Pendulum Calf · Posterior · Core", cue: "Pause at bottom · Zero bounce" },
];

const PREP_MODES: Record<
  PrepMode,
  { title: string; badge: string; note: string; hydration: string }
> = {
  prep: {
    title: "Cut / Prep",
    badge: "DEFICIT LOCKED",
    note: "Preserve bar speed & protein floor; let waist trend down before cutting carbs further.",
    hydration: "3.5–4.5L + ORS on heavy sweat days",
  },
  bulk: {
    title: "Lean Hypertrophy",
    badge: "SURPLUS FLOW",
    note: "Earn +2.5–5% load jumps inside target RIR; keep navel waist growth tight.",
    hydration: "4.0L+ · Pre/post-workout carb anchor",
  },
  peak: {
    title: "Peak Week Protocol",
    badge: "STAGE PRECISION",
    note: "Zero novel foods, steady sodium/water rhythm, crisp training execution without fatigue.",
    hydration: "Consistent electrolyte timing",
  },
};

export default function AppHubPage() {
  const [dietProfile, setDietProfile] = useState<SavedDietProfile | null>(null);
  const [prevSlotCount, setPrevSlotCount] = useState<number>(0);
  const [checkIns, setCheckIns] = useState<CheckInEntry[]>([]);
  const [lastProof, setLastProof] = useState<LastSessionProof | null>(null);
  const [activeDay, setActiveDay] = useState<number>(0);
  const [prepMode, setPrepMode] = useState<PrepMode>("prep");
  const [checkInOpen, setCheckInOpen] = useState<boolean>(false);
  const [draftWeight, setDraftWeight] = useState<string>("85");
  const [draftWaist, setDraftWaist] = useState<string>("40.5");
  const [savedToast, setSavedToast] = useState<string>("");
  const { calm, toggleCalm } = useCalmMode();

  useEffect(() => {
    try {
      const rawDiet = localStorage.getItem(DIET_KEY);
      if (rawDiet) {
        const parsed = JSON.parse(rawDiet) as SavedDietProfile;
        setDietProfile(parsed);
        if (parsed.weightKg) setDraftWeight(String(parsed.weightKg));
        if (parsed.waistIn) setDraftWaist(String(parsed.waistIn));
      }
    } catch {}

    try {
      const rawPrev = localStorage.getItem(PREV_KEY);
      if (rawPrev) {
        const parsed = JSON.parse(rawPrev) as Record<string, unknown>;
        setPrevSlotCount(Object.keys(parsed).length);
      }
    } catch {}

    try {
      const rawCheck = localStorage.getItem(CHECKINS_KEY);
      if (rawCheck) {
        const parsed = JSON.parse(rawCheck) as CheckInEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCheckIns(parsed);
          setDraftWeight(String(parsed[parsed.length - 1].weightKg));
          setDraftWaist(String(parsed[parsed.length - 1].waistIn));
        }
      }
    } catch {}

    try {
      const rawProof = localStorage.getItem(PROOF_KEY);
      if (rawProof) {
        setLastProof(JSON.parse(rawProof) as LastSessionProof);
      }
    } catch {}
  }, []);

  const computed = useMemo(() => {
    const latestCheck = checkIns.length > 0 ? checkIns[checkIns.length - 1] : null;
    const prevCheck = checkIns.length > 1 ? checkIns[checkIns.length - 2] : null;

    const weightKg = latestCheck?.weightKg ?? dietProfile?.weightKg ?? null;
    const waistIn = latestCheck?.waistIn ?? dietProfile?.waistIn ?? null;

    const waistDelta =
      latestCheck && prevCheck
        ? Number((latestCheck.waistIn - prevCheck.waistIn).toFixed(1))
        : null;
    const weightDelta =
      latestCheck && prevCheck
        ? Number((latestCheck.weightKg - prevCheck.weightKg).toFixed(1))
        : null;

    if (!weightKg) {
      return {
        calories: null,
        protein: null,
        proteinPct: 0,
        goalLabel: "Setup",
        weightKg: null,
        waistIn,
        waistDelta,
        weightDelta,
      };
    }

    const heightIn = Math.max(48, (dietProfile?.feet ?? 5) * 12 + (dietProfile?.inches ?? 7));
    const heightCm = heightIn * 2.54;
    const age = dietProfile?.age ?? 29;
    const sex = dietProfile?.sex ?? "male";
    const activity = dietProfile?.activity ?? 1.725;
    const goal = dietProfile?.goal ?? "cut";

    const bmr =
      sex === "male"
        ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
        : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
    const tdee = Math.round(bmr * activity);
    const delta = goal === "cut" ? -450 : goal === "bulk" ? 250 : 0;
    const calories = Math.max(1300, tdee + delta);
    const protein = Math.round(weightKg * (goal === "cut" ? 2.0 : 1.8));
    const proteinPct = Math.min(100, Math.round(((protein * 4) / calories) * 100));
    const goalLabel = goal === "cut" ? "Cut / Prep" : goal === "bulk" ? "Lean Bulk" : "Maintain";

    return {
      calories,
      protein,
      proteinPct,
      goalLabel,
      weightKg,
      waistIn,
      waistDelta,
      weightDelta,
    };
  }, [dietProfile, checkIns]);

  const sparkPoints = useMemo(() => {
    const base =
      checkIns.length >= 2
        ? checkIns.slice(-7).map((c) => c.waistIn)
        : [42.0, 41.7, 41.5, 41.2, 41.0, 40.7, 40.5];
    const min = Math.min(...base);
    const max = Math.max(...base);
    const span = Math.max(0.4, max - min);
    return base
      .map((val, i) => {
        const x = (i / Math.max(1, base.length - 1)) * 116 + 2;
        const y = 26 - ((val - min) / span) * 20;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [checkIns]);

  function handleSpotlightMove(e: MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
  }

  function saveFastedCheckIn() {
    const w = Number(draftWeight);
    const n = Number(draftWaist);
    if (!w || !n) return;
    const today = new Date().toISOString().slice(0, 10);
    const next = [...checkIns.slice(-11), { date: today, weightKg: w, waistIn: n }];
    setCheckIns(next);
    try {
      localStorage.setItem(CHECKINS_KEY, JSON.stringify(next));
      const merged: SavedDietProfile = {
        ...(dietProfile ?? {}),
        weightKg: w,
        waistIn: n,
      };
      localStorage.setItem(DIET_KEY, JSON.stringify(merged));
      setDietProfile(merged);
      void syncCheckInToCloud({ date: today, weightKg: w, waistIn: n });
    } catch {}
    setCheckInOpen(false);
    setSavedToast(`Logged ${w} kg · ${n}" navel waist (${today})`);
    setTimeout(() => setSavedToast(""), 3500);
  }

  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (computed.proteinPct / 100) * circumference;
  const modeMeta = PREP_MODES[prepMode];

  return (
    <div className={`relative min-h-screen overflow-hidden bg-[#090b0e] meso-grid-bg text-[#F3F5F8] px-4 py-8 sm:px-8 ${calm ? "brightness-90 contrast-95" : ""}`}>
      <div className="pointer-events-none absolute -top-44 left-1/2 h-[460px] w-[880px] -translate-x-1/2 rounded-full bg-emerald-500/15 blur-[140px]" />

      <div className="relative mx-auto flex max-w-5xl flex-col gap-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/12 px-3 py-0.5 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                Iron Command Hub
              </span>
              <span className="rounded-full border border-emerald-500/25 bg-[#11151B] px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                {modeMeta.badge}
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
              MesoTrack Hub
            </h1>
            <p className="text-xs sm:text-sm text-[#9AA4B2] tabular-nums-ui">
              riyan.bd@gmail.com · {modeMeta.hydration}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["prep", "bulk", "peak"] as PrepMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPrepMode(m)}
                className={`rounded-xl border px-3 py-2 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                  prepMode === m
                    ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200"
                    : "border-white/10 bg-[#11151B] text-[#9AA4B2] hover:text-white"
                }`}
              >
                {m}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCheckInOpen(true)}
              className="rounded-xl border border-amber-400/35 bg-amber-500/12 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 cursor-pointer"
            >
              + Fasted Check-In
            </button>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-[#C6CED8] transition hover:border-white/30 hover:text-white cursor-pointer"
              >
                Sign Out
              </button>
            </form>
          </div>
        </header>

        {savedToast && (
          <div className="flex items-center justify-between rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200">
            <span>✓ {savedToast}</span>
            <button
              type="button"
              onClick={() => setSavedToast("")}
              className="text-emerald-300/80 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {lastProof && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-100 tabular-nums-ui">
            <span>
              🏆 Last Earned Proof: <strong className="text-emerald-300">{lastProof.dayLabel}</strong> ·{" "}
              {lastProof.totalSets} sets · {lastProof.totalVolumeKg.toLocaleString()} kg volume
            </span>
            <span className="text-emerald-300/80">{lastProof.savedAt}</span>
          </div>
        )}

        {/* Hero Instrument Deck */}
        <section
          onMouseMove={handleSpotlightMove}
          className="relative overflow-hidden rounded-3xl border border-emerald-400/30 bg-gradient-to-br from-[#131b26] via-[#0d1218] to-[#090b0e] p-6 sm:p-8 shadow-[0_28px_90px_rgba(0,0,0,0.75)]"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-80 transition-opacity duration-300"
            style={{
              background:
                "radial-gradient(460px circle at var(--mx, 75%) var(--my, 20%), rgba(16,185,129,0.18), transparent 65%)",
            }}
          />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">
                {modeMeta.title} · Zero Guesswork
              </p>
              <h2 className="text-2xl sm:text-4xl font-black leading-[1.06] tracking-tight text-white">
                Earn every gram of tissue.{" "}
                <span className="bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-200 bg-clip-text text-transparent">
                  Lock the session.
                </span>
              </h2>
              <p className="text-sm text-[#A7B1BE] leading-relaxed">
                {modeMeta.note} Active cue for{" "}
                <span className="text-white font-semibold">{SPLIT_DAYS[activeDay].label}</span>:{" "}
                <span className="text-emerald-300">{SPLIT_DAYS[activeDay].cue}</span>.
              </p>

              {/* 6-Day Split Quick Strip */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SPLIT_DAYS.map((d, idx) => (
                  <button
                    key={d.day}
                    type="button"
                    onClick={() => setActiveDay(idx)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                      activeDay === idx
                        ? "border-emerald-400/75 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.2)]"
                        : "border-white/10 bg-[#090b0e]/75 text-[#9AA4B2] hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {d.day} · {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                href={`/app/workout?day=${activeDay + 1}`}
                className="group meso-cta-glow relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl border border-emerald-300/50 bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 px-6 py-3.5 text-sm font-extrabold text-[#05110B] transition hover:brightness-110 active:scale-[0.97]"
              >
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                <span className="relative">Launch {SPLIT_DAYS[activeDay].label}</span>
                <span className="relative transition-transform group-hover:translate-x-0.5">⚡</span>
              </Link>
              <Link
                href="/app/diet"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-6 py-3 text-sm font-semibold text-white transition hover:border-emerald-400/50 hover:bg-emerald-500/10 active:scale-[0.98]"
              >
                <span>Diet &amp; Macro Wizard</span>
              </Link>
              <Link
                href="/coaching"
                className="group flex items-center justify-between rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-left transition hover:border-amber-300/70 hover:bg-amber-500/15"
              >
                <div>
                  <span className="block text-sm font-bold text-amber-200">Hire a Coach</span>
                  <span className="block text-[11px] text-amber-100/75">1-on-1 Prep · 3 Spots Left</span>
                </div>
                <span className="text-sm font-semibold text-amber-300 transition group-hover:translate-x-0.5">→</span>
              </Link>
            </div>
          </div>

          {/* Telemetry Cluster */}
          <div className="relative mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#090b0e]/85 p-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">Daily Fuel</p>
                <p className="mt-1 text-2xl font-extrabold text-white tabular-nums-ui">
                  {computed.calories ? `${computed.calories}` : "Setup"}
                </p>
                <p className="text-[11px] text-emerald-300 tabular-nums-ui">
                  {computed.protein ? `${computed.protein}g P · ${computed.goalLabel}` : "Run Step 1–4"}
                </p>
              </div>
              <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                <circle cx="28" cy="28" r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4.5" />
                <circle
                  cx="28"
                  cy="28"
                  r={radius}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#090b0e]/85 p-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">Navel Waist</p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-300 tabular-nums-ui">
                  {computed.waistIn ? `${computed.waistIn}"` : "—"}
                </p>
                <p className="text-[11px] text-[#9AA4B2] tabular-nums-ui">
                  {computed.waistDelta !== null
                    ? `${computed.waistDelta <= 0 ? "▼" : "▲"} ${Math.abs(computed.waistDelta)}" vs last`
                    : "7-pt trend curve"}
                </p>
              </div>
              <svg className="h-9 w-28 overflow-visible" viewBox="0 0 120 30" aria-hidden="true">
                <polyline
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={sparkPoints}
                />
              </svg>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#090b0e]/85 p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">Overload Slots</p>
              <p className="mt-1 text-2xl font-extrabold text-white tabular-nums-ui">
                {prevSlotCount > 0 ? prevSlotCount : "Ready"}
              </p>
              <p className="mt-0.5 text-[11px] text-[#7D8794]">Tap-to-fill Next: targets</p>
            </div>

            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] p-4">
              <p className="text-[11px] uppercase tracking-wider text-amber-300">Morning Scale</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-200 tabular-nums-ui">
                {computed.weightKg ? `${computed.weightKg} kg` : "Fasted AM"}
              </p>
              <p className="mt-0.5 text-[11px] text-amber-200/75 tabular-nums-ui">
                {computed.weightDelta !== null
                  ? `${computed.weightDelta <= 0 ? "▼" : "▲"} ${Math.abs(computed.weightDelta)} kg delta`
                  : "Post-bathroom, empty stomach"}
              </p>
            </div>
          </div>
        </section>

        {/* Portal Launchers */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Link
            href="/app/workout"
            onMouseMove={handleSpotlightMove}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#11151B] p-6 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400/55"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              style={{
                background:
                  "radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(16,185,129,0.16), transparent 70%)",
              }}
            />
            <div className="relative space-y-3">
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
                Semantic set badges, tap-to-fill <span className="text-emerald-300 font-medium">Next:</span>{" "}
                overload pills, auto-starting floating rest dock, and the emerald session-lock CTA.
              </p>
            </div>
            <div className="relative mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-semibold text-emerald-300">
              <span>Enter Iron Deck</span>
              <span className="tabular-nums-ui text-[#9AA4B2]">RIR · Partials · Timer</span>
            </div>
          </Link>

          <Link
            href="/app/diet"
            onMouseMove={handleSpotlightMove}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#11151B] p-6 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-400/55"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              style={{
                background:
                  "radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(16,185,129,0.16), transparent 70%)",
              }}
            />
            <div className="relative space-y-3">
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
                Combined <span className="text-white font-medium">ft | in</span> height box, US Navy
                tape BF% &amp; LBM, Mifflin-St Jeor targets, and weighed Bangladeshi staple charts.
              </p>
            </div>
            <div className="relative mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-semibold text-emerald-300">
              <span>{dietProfile ? "Update Saved Plan" : "Start 4-Step Setup"}</span>
              <span className="tabular-nums-ui text-[#9AA4B2]">LBM · BF% · Staples</span>
            </div>
          </Link>
        </section>

        <SacredCalmBanner calm={calm} onToggle={toggleCalm} />
        <RhythmAdaptationCard />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <MuscleMapHeatOverlay />
          <PlateBarLoaderVisualizer />
        </div>
        <MesocycleChapterTimeline />

        {/* Bottom Standards Strip */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#11151B]/80 p-4">
            <p className="text-xs font-bold text-white">Double Progression</p>
            <p className="mt-1 text-xs text-[#9AA4B2]">
              Earn weight jumps inside your RIR window instead of ego-lifting sloppy reps.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#11151B]/80 p-4">
            <p className="text-xs font-bold text-white">Local Staple Precision</p>
            <p className="mt-1 text-xs text-[#9AA4B2]">
              Chicken breast, cooked rice, dal, eggs, oats, and measured oil—zero guesswork.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#11151B]/80 p-4">
            <p className="text-xs font-bold text-white">Honest Check-Ins</p>
            <p className="mt-1 text-xs text-[#9AA4B2]">
              Fasted morning weight + relaxed navel waist trends beat daily scale panic.
            </p>
          </div>
        </section>
      </div>

      {/* Fasted Check-In Modal */}
      {checkInOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#11151B] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Log Fasted Check-In</h3>
              <button
                type="button"
                onClick={() => setCheckInOpen(false)}
                className="text-xs text-[#9AA4B2] hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="mt-1.5 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Empty stomach, post-bathroom, before water or food. Tape snug at the navel (inches).
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs text-[#9AA4B2]">
                Morning Weight (kg)
                <input
                  type="number"
                  step="0.1"
                  value={draftWeight}
                  onChange={(e) => setDraftWeight(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#090b0e] px-3 py-2 text-sm text-white tabular-nums-ui"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-[#9AA4B2]">
                Navel Waist (in)
                <input
                  type="number"
                  step="0.1"
                  value={draftWaist}
                  onChange={(e) => setDraftWaist(e.target.value)}
                  className="rounded-lg border border-white/15 bg-[#090b0e] px-3 py-2 text-sm text-white tabular-nums-ui"
                />
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCheckInOpen(false)}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-[#9AA4B2] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveFastedCheckIn}
                className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-4 py-2 text-xs font-bold text-[#05110B] hover:brightness-110 cursor-pointer"
              >
                Save Check-In
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
