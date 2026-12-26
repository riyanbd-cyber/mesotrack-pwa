
"use client";

import { DailyDietTracker } from "@/components/DailyDietTracker";
import { WeekSelector, useWeekState } from "@/components/WeekSelector";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RhythmAdaptationCard } from "@/components/MesoCraftModules";
import { getAuthedUserId, pullDietProfileFromCloud, syncDietProfileToCloud } from "@/lib/mesotrackSync";
import { buildDietPlanSnapshot } from "@/lib/dietPlanEngine";

type Sex = "male" | "female";
type Goal = "cut" | "maintain" | "bulk";

interface Profile {
  sex: Sex;
  age: number;
  feet: number;
  inches: number;
  weightKg: number;
  activity: number;
  waistIn: number;
  neckIn: number;
  hipIn: number;
  goal: Goal;
}

const STORAGE_KEY = "mesotrack_diet_plan_v1";

const DEFAULT_PROFILE: Profile = {
  sex: "male",
  age: 26,
  feet: 5,
  inches: 7,
  weightKg: 75,
  activity: 1.55,
  waistIn: 35,
  neckIn: 15,
  hipIn: 38,
  goal: "cut",
};

const ACTIVITY_OPTIONS = [
  { label: "Sedentary (Desk job, little exercise)", value: 1.2 },
  { label: "Light (1–3 gym days/week)", value: 1.375 },
  { label: "Moderate (4–5 gym days/week)", value: 1.55 },
  { label: "Hardcore (6 days heavy lifting)", value: 1.725 },
];

export default function DietClient() {
  const { weeks: dietWeeks, activeWeek: dietWeek, setActiveWeek: setDietWeek, addNextWeek: addDietWeek, deleteWeek: deleteDietWeek } = useWeekState("mesotrack_diet");
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [savedMsg, setSavedMsg] = useState("");
  const [cloudSynced, setCloudSynced] = useState(false);
  const [showBudgetDrawer, setShowBudgetDrawer] = useState(false);
  const [oilTbsp, setOilTbsp] = useState(1);
  const [checkedMeals, setCheckedMeals] = useState<Record<string, boolean>>({});
  const [rawCookedMode, setRawCookedMode] = useState<"raw" | "cooked">("raw");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Profile;
        setProfile((p) => ({ ...p, ...parsed }));
      }
    } catch {}
    void (async () => {
      const uid = await getAuthedUserId();
      if (!uid) return;
      const remote = await pullDietProfileFromCloud();
      if (remote) {
        setProfile((p) => ({ ...p, ...remote }));
        setCloudSynced(true);
      }
    })();
  }, []);

  const metrics = useMemo(() => {
    const heightIn = Math.max(48, profile.feet * 12 + profile.inches);
    const heightCm = heightIn * 2.54;
    const heightM = heightCm / 100;
    const bmi = profile.weightKg / (heightM * heightM);

    // Mifflin-St Jeor BMR
    const bmr =
      profile.sex === "male"
        ? 10 * profile.weightKg + 6.25 * heightCm - 5 * profile.age + 5
        : 10 * profile.weightKg + 6.25 * heightCm - 5 * profile.age - 161;
    const tdee = Math.round(bmr * profile.activity);

    // US Navy Body Fat % (inches)
    let bfPercent = 18;
    if (profile.sex === "male" && profile.waistIn > profile.neckIn) {
      bfPercent =
        86.01 * Math.log10(profile.waistIn - profile.neckIn) -
        70.041 * Math.log10(heightIn) +
        36.76;
    } else if (
      profile.sex === "female" &&
      profile.waistIn + profile.hipIn > profile.neckIn
    ) {
      bfPercent =
        163.205 *
          Math.log10(profile.waistIn + profile.hipIn - profile.neckIn) -
        97.684 * Math.log10(heightIn) -
        78.387;
    }
    bfPercent = Math.max(4, Math.min(55, bfPercent));

    const fatMassKg = profile.weightKg * (bfPercent / 100);
    const leanMassKg = profile.weightKg - fatMassKg;

    let bmiLabel = "Healthy Weight";
    if (bmi < 18.5) bmiLabel = "Underweight";
    else if (bmi >= 25 && bmi < 30) bmiLabel = "Overweight (or high muscle)";
    else if (bmi >= 30) bmiLabel = "Obese (check waist & BF%)";

    const goalDelta =
      profile.goal === "cut" ? -450 : profile.goal === "bulk" ? 250 : 0;
    const targetCalories = Math.max(1300, tdee + goalDelta);
    const proteinG = Math.round(profile.weightKg * (profile.goal === "cut" ? 2.0 : 1.8));
    const fatG = Math.round(Math.max(40, (targetCalories * 0.23) / 9));
    const carbsG = Math.max(
      80,
      Math.round((targetCalories - proteinG * 4 - fatG * 9) / 4)
    );
    const waterL = Number((profile.weightKg * 0.04).toFixed(1));

    return {
      bmi: Number(bmi.toFixed(1)),
      bmiLabel,
      bmr: Math.round(bmr),
      tdee,
      bfPercent: Number(bfPercent.toFixed(1)),
      leanMassKg: Number(leanMassKg.toFixed(1)),
      fatMassKg: Number(fatMassKg.toFixed(1)),
      targetCalories,
      proteinG,
      fatG,
      carbsG,
      waterL,
    };
  }, [profile]);

  const dietChart = useMemo(() => {
    const chickenG = Math.max(200, Math.round((metrics.proteinG * 0.55) / 0.23 / 10) * 10);
    const cookedRiceG = Math.max(200, Math.round((metrics.carbsG * 0.55) / 0.28 / 10) * 10);
    const oatsG = Math.max(40, Math.round((metrics.carbsG * 0.15) / 0.66 / 5) * 5);

    return [
      {
        meal: "Meal 1 — First Meal / Pre-Work",
        items: [
          `3 whole eggs + 2 egg whites`,
          `${oatsG}g oats (or 2 slices brown bread)`,
          `1 medium banana (kola)`,
        ],
        note: "Steady energy + morning protein anchor",
      },
      {
        meal: "Meal 2 — Main Midday Meal",
        items: [
          `${Math.round(chickenG * 0.5)}g chicken breast (raw weight)`,
          `${Math.round(cookedRiceG * 0.5)}g cooked white rice`,
          `150g thick/watery dal (lentils) + salad`,
        ],
        note: "Keep cooking oil measured (max 1 tsp)",
      },
      {
        meal: "Meal 3 — Pre-Workout / Evening",
        items: [
          `2 slices brown bread (or 150g boiled potato)`,
          `1 tbsp peanut butter or 1 banana`,
          `Water + 1 packet ORS if training hard in heat`,
        ],
        note: "Light, fast-digesting carbs before lifting",
      },
      {
        meal: "Meal 4 — Post-Workout Dinner",
        items: [
          `${Math.round(chickenG * 0.5)}g chicken breast (raw weight) or lean fish`,
          `${Math.round(cookedRiceG * 0.5)}g cooked white rice`,
          `150g dal + mixed vegetables`,
        ],
        note: "Replenishes glycogen and supports recovery",
      },
    ];
  }, [metrics]);

  function savePlan() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      setSavedMsg("Plan saved locally.");
      void syncDietProfileToCloud(profile).then((ok) => {
        if (ok) {
          setCloudSynced(true);
          setSavedMsg("Plan saved & synced to Supabase.");
        }
      });
      setTimeout(() => setSavedMsg(""), 3000);
    } catch {}
  }

  return (
    <div className="min-h-screen bg-[#090b0e] text-[#F3F5F8] px-4 py-8 sm:px-6">
      <WeekSelector weeks={dietWeeks} activeWeek={dietWeek} onSelectWeek={setDietWeek} onAddWeek={addDietWeek} label="Macro Week" onDeleteWeek={deleteDietWeek} />
      <div className="mx-auto max-w-3xl flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#34d399]">
              MesoTrack · Precision Nutrition
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Your Nutrition Setup
            </h1>
          
          <div className="mt-2 flex items-center gap-2">
            <Link href="/coach/workspace" className="shrink-0 whitespace-nowrap rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-[#34d399] hover:bg-emerald-500/25">
              Coach
            </Link>
            <form action="/auth/signout" method="POST" className="shrink-0">
            <button type="submit" className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/20 cursor-pointer">
              Sign Out
            </button>
          </form>
          </div>
        </div>
          <Link href={`/app/workout?week=${1}`} className="group flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-gradient-to-r from-[#0e241d] via-[#0b1a16] to-[#0c1520] px-4 py-2.5 shadow-[0_10px_28px_-12px_rgba(16,185,129,0.35)] transition-all duration-150 hover:border-emerald-500/35 hover:brightness-110 active:scale-[0.99]"><div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-[#34d399]">🏋️</span><div className="leading-tight"><div className="text-sm font-semibold text-[#34d399]">Workout Portal</div><div className="text-[11px] text-[#34d399]">Week {1} · Push/Pull/Legs</div></div></div><span className="rounded-md border border-emerald-500/35 bg-[#050706] px-2.5 py-1 text-xs font-medium text-[#34d399] transition-transform duration-150 group-hover:translate-x-0.5">Train →</span></Link>
        </div>

        {/* 4-Step Progress Strip */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { n: 1, label: "1. Info" },
            { n: 2, label: "2. Stats" },
            { n: 3, label: "3. Goal" },
            { n: 4, label: "4. Diet" },
          ].map((item) => (
            <button
              key={item.n}
              type="button"
              onClick={() => setStep(item.n as 1 | 2 | 3 | 4)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                step === item.n
                  ? "border-emerald-500/35 bg-emerald-500/15 text-[#34d399]"
                  : step > item.n
                  ? "border-emerald-500/35 bg-[#11151B] text-[#F3F5F8]"
                  : "border-emerald-500/35 bg-[#050706] text-[#9AA4B2]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* STEP 1 */}
        {step === 1 && (
          <div className="rounded-2xl border border-emerald-500/35 bg-[#11151B] p-6 flex flex-col gap-5">
            <div>
              <h2 className="text-lg font-semibold">Step 1: Basic Information</h2>
              <p className="text-xs text-[#9AA4B2] mt-1">
                Height in feet/inches and tape measurements in inches—just like a local tailor measures.
              </p>
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-[#34d399]">
                <span className="mt-0.5 text-sm leading-none">⚠️</span>
                <p>
                  <strong className="font-semibold text-[#34d399]">Empty-stomach rule:</strong> Weigh yourself and take your waist/neck tape measurements first thing in the morning—on an empty stomach, after using the bathroom, and before drinking water or eating. Keep the tape snug but not compressing your skin.
                </p>
              </div>
              <p className="hidden">
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1 text-xs text-[#9AA4B2]">
                Sex
                <select
                  value={profile.sex}
                  onChange={(e) => setProfile({ ...profile, sex: e.target.value as Sex })}
                  className="rounded-lg border border-emerald-500/35 bg-[#090b0e] px-3 py-2 text-sm text-[#34d399]"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-[#9AA4B2]">
                Age
                <input
                  type="number"
                  value={profile.age}
                  onChange={(e) => setProfile({ ...profile, age: Number(e.target.value) || 0 })}
                  className="rounded-lg border border-emerald-500/35 bg-[#090b0e] px-3 py-2 text-sm text-[#34d399] tabular-nums-ui"
                />
              </label>
              <div className="col-span-2 flex flex-col gap-1 text-xs text-[#9AA4B2]">
                <span>Height</span>
                <div className="flex items-center rounded-lg border border-emerald-500/35 bg-[#090b0e] px-3 py-2 focus-within:border-emerald-500/35 transition">
                  <div className="flex flex-1 items-center gap-2 pr-3">
                    <input
                      type="number"
                      min={3}
                      max={8}
                      aria-label="Height feet"
                      value={profile.feet}
                      onChange={(e) => setProfile({ ...profile, feet: Number(e.target.value) || 0 })}
                      className="w-full bg-transparent text-sm text-[#34d399] outline-none tabular-nums-ui"
                    />
                    <span className="shrink-0 rounded bg-[#050706]] px-1.5 py-0.5 text-[11px] font-semibold text-[#34d399]">
                      ft
                    </span>
                  </div>
                  <span className="h-5 w-px bg-[#050706]" />
                  <div className="flex flex-1 items-center gap-2 pl-3">
                    <input
                      type="number"
                      min={0}
                      max={11}
                      aria-label="Height inches"
                      value={profile.inches}
                      onChange={(e) => setProfile({ ...profile, inches: Number(e.target.value) || 0 })}
                      className="w-full bg-transparent text-sm text-[#34d399] outline-none tabular-nums-ui"
                    />
                    <span className="shrink-0 rounded bg-[#050706]] px-1.5 py-0.5 text-[11px] font-semibold text-[#34d399]">
                      in
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs text-[#9AA4B2]">
                Current Weight (kg)
                <input
                  type="number"
                  step="0.5"
                  value={profile.weightKg}
                  onChange={(e) => setProfile({ ...profile, weightKg: Number(e.target.value) || 0 })}
                  className="rounded-lg border border-emerald-500/35 bg-[#090b0e] px-3 py-2 text-sm text-[#34d399] tabular-nums-ui"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-[#9AA4B2]">
                Training / Activity Level
                <select
                  value={profile.activity}
                  onChange={(e) => setProfile({ ...profile, activity: Number(e.target.value) })}
                  className="rounded-lg border border-emerald-500/35 bg-[#090b0e] px-3 py-2 text-sm text-[#34d399]"
                >
                  {ACTIVITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-4 flex flex-col gap-3">
              <p className="text-xs font-semibold text-[#34d399]">
                Tape Measurements (for Body Fat % &amp; Lean Body Mass)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs text-[#9AA4B2]">
                  Navel Waist (in)
                  <input
                    type="number"
                    step="0.5"
                    value={profile.waistIn}
                    onChange={(e) => setProfile({ ...profile, waistIn: Number(e.target.value) || 0 })}
                    className="rounded-lg border border-emerald-500/35 bg-[#090b0e] px-3 py-2 text-sm text-[#34d399] tabular-nums-ui"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[#9AA4B2]">
                  Neck (in)
                  <input
                    type="number"
                    step="0.5"
                    value={profile.neckIn}
                    onChange={(e) => setProfile({ ...profile, neckIn: Number(e.target.value) || 0 })}
                    className="rounded-lg border border-emerald-500/35 bg-[#090b0e] px-3 py-2 text-sm text-[#34d399] tabular-nums-ui"
                  />
                </label>
                {profile.sex === "female" && (
                  <label className="flex flex-col gap-1 text-xs text-[#9AA4B2]">
                    Hip (in)
                    <input
                      type="number"
                      step="0.5"
                      value={profile.hipIn}
                      onChange={(e) => setProfile({ ...profile, hipIn: Number(e.target.value) || 0 })}
                      className="rounded-lg border border-emerald-500/35 bg-[#090b0e] px-3 py-2 text-sm text-[#34d399] tabular-nums-ui"
                    />
                  </label>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-3 text-sm font-bold text-[#05110B] hover:brightness-110 transition cursor-pointer"
            >
              Calculate My Body Stats →
            </button>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="rounded-2xl border border-emerald-500/35 bg-[#11151B] p-6 flex flex-col gap-5">
            <div>
              <h2 className="text-lg font-semibold">Step 2: Your Body Composition &amp; Maintenance</h2>
              <p className="text-xs text-[#9AA4B2] mt-1">
                Estimated using the Mifflin-St Jeor formula and US Navy tape-measure method.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-emerald-500/35 bg-[#090b0e] p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">Body Fat %</p>
                <p className="mt-1 text-2xl font-bold text-[#34d399] tabular-nums-ui">{metrics.bfPercent}%</p>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-[#090b0e] p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">Lean Body Mass</p>
                <p className="mt-1 text-2xl font-bold text-[#34d399] tabular-nums-ui">{metrics.leanMassKg} kg</p>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-[#090b0e] p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">Fat Mass</p>
                <p className="mt-1 text-2xl font-bold text-[#34d399] tabular-nums-ui">{metrics.fatMassKg} kg</p>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-[#090b0e] p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">BMI</p>
                <p className="mt-1 text-2xl font-bold text-[#34d399] tabular-nums-ui">{metrics.bmi}</p>
                <p className="text-[11px] text-[#9AA4B2] mt-0.5">{metrics.bmiLabel}</p>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-[#090b0e] p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#9AA4B2]">BMR (Resting)</p>
                <p className="mt-1 text-2xl font-bold text-[#34d399] tabular-nums-ui">{metrics.bmr}</p>
                <p className="text-[11px] text-[#9AA4B2] mt-0.5">kcal / day</p>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4">
                <p className="text-[11px] uppercase tracking-wider text-[#34d399]">Maintenance (TDEE)</p>
                <p className="mt-1 text-2xl font-bold text-[#34d399] tabular-nums-ui">{metrics.tdee}</p>
                <p className="text-[11px] text-[#34d399] mt-0.5">kcal / day to stay same</p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-emerald-500/35 bg-[#050706]] px-4 py-3 text-sm text-[#9AA4B2] hover:text-[#34d399] cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-3 text-sm font-bold text-[#05110B] hover:brightness-110 transition cursor-pointer"
              >
                Choose My Goal →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="rounded-2xl border border-emerald-500/35 bg-[#11151B] p-6 flex flex-col gap-5">
            <div>
              <h2 className="text-lg font-semibold">Step 3: What Is Your Goal?</h2>
              <p className="text-xs text-[#9AA4B2] mt-1">
                We suggest calories based on your {metrics.tdee} kcal maintenance.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: "cut", title: "Lose Weight (Cut)", desc: "-450 kcal/day · Keep muscle" },
                { id: "maintain", title: "Maintain Weight", desc: "At TDEE · Recomp & performance" },
                { id: "bulk", title: "Gain Muscle (Bulk)", desc: "+250 kcal/day · Clean lean bulk" },
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setProfile({ ...profile, goal: g.id as Goal })}
                  className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                    profile.goal === g.id
                      ? "border-emerald-500/35 bg-emerald-500/15"
                      : "border-emerald-500/35 bg-[#090b0e] hover:border-emerald-500/35"
                  }`}
                >
                  <p className="text-sm font-bold text-[#34d399]">{g.title}</p>
                  <p className="text-xs text-[#9AA4B2] mt-1">{g.desc}</p>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-emerald-500/35 bg-[#090b0e] p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div>
                <p className="text-[11px] uppercase text-[#9AA4B2]">Daily Calories</p>
                <p className="text-xl font-bold text-[#34d399] tabular-nums-ui">{metrics.targetCalories}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-[#9AA4B2]">Protein</p>
                <p className="text-xl font-bold text-[#34d399] tabular-nums-ui">{metrics.proteinG}g</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-[#9AA4B2]">Carbs</p>
                <p className="text-xl font-bold text-[#34d399] tabular-nums-ui">{metrics.carbsG}g</p>
              </div>
              <div>
                <p className="text-[11px] uppercase text-[#9AA4B2]">Fat</p>
                <p className="text-xl font-bold text-[#34d399] tabular-nums-ui">{metrics.fatG}g</p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-xl border border-emerald-500/35 bg-[#050706]] px-4 py-3 text-sm text-[#9AA4B2] hover:text-[#34d399] cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="flex-1 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-3 text-sm font-bold text-[#05110B] hover:brightness-110 transition cursor-pointer"
              >
                Generate My Diet Chart →
              </button>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="rounded-2xl border border-emerald-500/35 bg-[#11151B] p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">Step 4: Daily Diet Accountability · <button type="button" onClick={(e) => { e.stopPropagation(); setRawCookedMode((m) => (m === "raw" ? "cooked" : "raw")); }} className="ml-1 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-[#34d399]">{rawCookedMode === "raw" ? "Raw Basis" : "Cooked Basis"}</button></h2>
                <p className="text-xs text-[#9AA4B2] mt-1">
                  Target: <span className="text-[#34d399] font-semibold tabular-nums-ui">{metrics.targetCalories} kcal</span> · {metrics.proteinG}g P · {metrics.carbsG}g C · {metrics.fatG}g F · {metrics.waterL}L water/day
                </p>
              </div>
              <button
                type="button"
                onClick={savePlan}
                className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-[#34d399] hover:bg-emerald-500/25 cursor-pointer"
              >
                Save Plan
              </button>
            </div>

            {savedMsg && <p className="text-xs text-[#34d399]">{savedMsg}</p>}


                  <DailyDietTracker key={`${dietWeek}-${metrics.targetCalories}-${metrics.proteinG}-${metrics.carbsG}-${metrics.fatG}`} week={dietWeek} targetMacros={{ kcal: Math.round(metrics.targetCalories), p: Math.round(metrics.proteinG), c: Math.round(metrics.carbsG), f: Math.round(metrics.fatG) }} plan={buildDietPlanSnapshot(dietWeek, "raw", { kcal: Math.round(metrics.targetCalories), p: Math.round(metrics.proteinG), c: Math.round(metrics.carbsG), f: Math.round(metrics.fatG) })} />
<div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-xl border border-emerald-500/35 bg-[#050706]] px-4 py-3 text-sm text-[#9AA4B2] hover:text-[#34d399] cursor-pointer"
              >
                ← Adjust Goal
              </button>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-emerald-500/35 bg-[#050706]] px-4 py-3 text-sm text-[#9AA4B2] hover:text-[#34d399] cursor-pointer"
              >
                Start Over
              </button>
            </div>
          </div>
        )}

        <RhythmAdaptationCard />
        {/* BD Budget Protein & Oil-Trap Drawer */}
        <div className="rounded-2xl border border-emerald-500/35 bg-[#11151B] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#34d399]">
                Dhaka Kitchen Guard
              </p>
              <h3 className="text-sm font-bold text-[#34d399]">
                Budget Protein Value &amp; Cooking Oil Trap
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowBudgetDrawer((v) => !v)}
              className="rounded-lg border border-emerald-500/35 bg-[#050706]] px-3 py-1.5 text-xs font-semibold text-[#34d399] hover:border-emerald-500/35 cursor-pointer"
            >
              {showBudgetDrawer ? "Hide Guard" : "Open Guard"}
            </button>
          </div>
          {showBudgetDrawer && (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/35 bg-[#090b0e] p-4 space-y-2 text-xs">
                <p className="font-bold text-[#34d399]">Typical Protein Density (per 100g)</p>
                <div className="flex justify-between text-[#C6CED8]"><span>Chicken Breast (raw)</span><span className="tabular-nums-ui">~23g P</span></div>
                <div className="flex justify-between text-[#C6CED8]"><span>Whole Egg (1 large ~50g)</span><span className="tabular-nums-ui">~6.3g P</span></div>
                <div className="flex justify-between text-[#C6CED8]"><span>Rui / Pangash / Tilapia</span><span className="tabular-nums-ui">~18–20g P</span></div>
                <div className="flex justify-between text-[#C6CED8]"><span>Thick Dal (cooked)</span><span className="tabular-nums-ui">~7–9g P</span></div>
              </div>
              <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-[#34d399]">Hidden Curry Oil Calculator</p>
                  <span className="font-bold text-[#34d399] tabular-nums-ui">+{oilTbsp * 120} kcal</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  value={oilTbsp}
                  onChange={(e) => setOilTbsp(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
                <p className="text-[#C6CED8] tabular-nums-ui">
                  {oilTbsp} tbsp oil (~{Number((oilTbsp * 13.5).toFixed(1))}–{Number((oilTbsp * 14).toFixed(1))}g) ≈ {oilTbsp * 120} kcal. Measure oil before bhuna/tarka so cuts stay honest.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
);
}
