"use client";

import { useState } from "react";
import DailyTarget from "@/components/DailyTarget";
import { computeBodyStats, type DietProfile } from "@/lib/dietProfile";
import { setDietValues } from "@/lib/dietStore";
import type { DietGoal, DietSex } from "@/lib/nutritionTargets";

const ACTIVITY_OPTIONS = [
  { label: "Little exercise", value: 1.2 },
  { label: "1–3 gym days a week", value: 1.375 },
  { label: "4–5 gym days a week", value: 1.55 },
  { label: "6 days of heavy lifting", value: 1.725 },
];

const GOALS: { id: DietGoal; title: string; desc: string }[] = [
  { id: "cut", title: "Lose fat", desc: "−450 kcal" },
  { id: "maintain", title: "Maintain", desc: "Stay the same" },
  { id: "bulk", title: "Build muscle", desc: "+250 kcal" },
];

const INPUT =
  "w-full rounded-xl border border-line bg-field px-3 py-2.5 text-base text-fg outline-none focus:border-accent tabular-nums-ui sm:text-sm";

function NumberField({
  label,
  value,
  onChange,
  step,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: string;
}) {
  const [text, setText] = useState(String(value));
  return (
    <label className="flex flex-col gap-1.5 text-xs text-muted">
      {label}
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(Math.max(0, Number(e.target.value) || 0));
        }}
        className={INPUT}
      />
    </label>
  );
}

export default function DietSetup({
  initial,
  onSaved,
  lockedBy,
  onDetails,
}: {
  initial: DietProfile;
  onSaved?: () => void;
  /** The coach who decides the goal and target. */
  lockedBy?: string;
  /** A coach is filling this in for a client: only the details, and nothing is saved here. */
  onDetails?: (profile: DietProfile) => void;
}) {
  const [profile, setProfile] = useState(initial);
  const [error, setError] = useState("");
  const set = (patch: Partial<DietProfile>) => setProfile((p) => ({ ...p, ...patch }));
  const complete = profile.age > 0 && profile.feet > 0 && profile.weightKg > 0;
  const stats = computeBodyStats(profile);

  return (
    <form
      className="flex flex-col gap-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (!complete) return;
        if (onDetails) return onDetails(profile);
        if (setDietValues({ profile })) onSaved?.();
        else setError("Couldn't save on this device. Check that browser storage is allowed.");
      }}
    >
      <section>
        <h2 className="text-base font-semibold">{onDetails ? "Their details" : "About you"}</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-xs text-muted">
            Sex
            <select value={profile.sex} onChange={(e) => set({ sex: e.target.value as DietSex })} className={INPUT}>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </label>
          <NumberField label="Age" value={profile.age} onChange={(age) => set({ age })} />
          <NumberField label="Height (ft)" value={profile.feet} onChange={(feet) => set({ feet })} />
          <NumberField label="Height (in)" value={profile.inches} onChange={(inches) => set({ inches })} />
          <NumberField label="Weight (kg)" step="0.1" value={profile.weightKg} onChange={(weightKg) => set({ weightKg })} />
          <NumberField label="Waist at navel (in)" step="0.1" value={profile.waistIn} onChange={(waistIn) => set({ waistIn })} />
          <NumberField label="Neck (in)" step="0.1" value={profile.neckIn} onChange={(neckIn) => set({ neckIn })} />
          {profile.sex === "female" && (
            <NumberField label="Hip (in)" step="0.1" value={profile.hipIn} onChange={(hipIn) => set({ hipIn })} />
          )}
        </div>
        <label className="mt-3 flex flex-col gap-1.5 text-xs text-muted">
          Activity
          <select value={profile.activity} onChange={(e) => set({ activity: Number(e.target.value) })} className={INPUT}>
            {ACTIVITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </label>
        <p className="mt-3 text-xs text-muted">Measure in the morning, before eating or drinking.</p>
      </section>

      {lockedBy && (
        <p className="text-sm text-muted">
          {lockedBy} set your goal and your daily target of <span className="font-semibold text-fg">{stats.calories.toLocaleString()} kcal</span>.
        </p>
      )}
      {!lockedBy && !onDetails && <section>
        <h2 className="text-base font-semibold">Goal</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {GOALS.map((g) => {
            const active = profile.goal === g.id;
            return (
              <button
                key={g.id}
                type="button"
                aria-pressed={active}
                // A new goal needs a new number, unless a coach picked it.
                onClick={() => set({ goal: g.id, targets: profile.targets?.own ? undefined : profile.targets })}
                className={`cursor-pointer rounded-xl border px-3 py-3 text-left transition ${
                  active ? "border-accent bg-accent/10" : "border-transparent bg-panel hover:bg-field"
                }`}
              >
                <span className="block text-sm font-semibold text-fg">{g.title}</span>
                <span className="mt-0.5 block text-xs text-muted">{g.desc}</span>
              </button>
            );
          })}
        </div>
      </section>}

      {complete && !lockedBy && !onDetails && (
        <section className="rounded-2xl bg-panel p-5">
          <DailyTarget key={profile.goal} profile={profile} onChange={(targets) => set({ targets })} />
          <details className="mt-4 text-sm text-muted">
            <summary className="cursor-pointer">Body stats</summary>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 tabular-nums-ui">
              {[
                ["Body fat", `${stats.bodyFat}%`],
                ["Lean mass", `${stats.leanMassKg} kg`],
                ["Fat mass", `${stats.fatMassKg} kg`],
                ["BMI", stats.bmi],
                ["Resting burn", `${stats.bmr} kcal`],
                ["Maintenance", `${stats.tdee} kcal`],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-2">
                  <dt>{label}</dt>
                  <dd className="text-fg">{value}</dd>
                </div>
              ))}
            </dl>
          </details>
        </section>
      )}

      <div>
        <button
          type="submit"
          disabled={!complete}
          className="w-full cursor-pointer rounded-xl bg-accent px-5 py-3.5 text-sm font-semibold text-ink transition hover:brightness-110 disabled:opacity-40"
        >
          {onDetails ? "Next: make the plan" : "Save and see meals"}
        </button>
        {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
      </div>
    </form>
  );
}
