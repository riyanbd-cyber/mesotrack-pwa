"use client";

import { useState } from "react";
import { Field, INPUT } from "@/components/ui";
import { computeBodyStats, type DietProfile } from "@/lib/dietProfile";
import { splitCalories } from "@/lib/nutritionTargets";

const STEP = 50;
const LIMITS = { calories: [1200, 6000], protein: [20, 500], carbs: [20, 1000], fat: [20, 300] } as const;
type Key = keyof typeof LIMITS;
const MACROS: [Key, string][] = [["protein", "Protein (g)"], ["carbs", "Carbs (g)"], ["fat", "Fat (g)"]];
const inRange = (key: Key, n: number) => n >= LIMITS[key][0] && n <= LIMITS[key][1];

/** The suggested calories and macros, which people can change. Changing one updates the others. */
export default function DailyTarget({ profile, forClient, onChange }: {
  profile: DietProfile;
  /** A coach is setting it for a client. */
  forClient?: boolean;
  onChange: (targets: DietProfile["targets"]) => void;
}) {
  const own = !forClient;
  const now = computeBodyStats(profile);
  const suggested = computeBodyStats({ ...profile, targets: undefined });
  // What's being typed, kept until it's a number we can use.
  const [draft, setDraft] = useState<{ key: Key; text: string } | null>(null);
  const difference = now.calories - suggested.calories;

  function change(key: Key, value: number) {
    if (key === "calories") return onChange({ calories: value, ...splitCalories(value, profile), own });
    const next = { protein: now.protein, carbs: now.carbs, fat: now.fat, [key]: value };
    onChange({ ...next, calories: next.protein * 4 + next.carbs * 4 + next.fat * 9, own });
  }

  function step(by: number) {
    setDraft(null);
    const [low, high] = LIMITS.calories;
    // To the next round number: 2,610 goes down to 2,600, then 2,550.
    const next = by > 0 ? Math.floor(now.calories / STEP) * STEP + STEP : Math.ceil(now.calories / STEP) * STEP - STEP;
    change("calories", Math.min(high, Math.max(low, next)));
  }

  const input = (key: Key) => ({
    type: "number",
    inputMode: "numeric" as const,
    required: true,
    min: LIMITS[key][0],
    max: LIMITS[key][1],
    value: draft?.key === key ? draft.text : String(now[key]),
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = Math.round(Number(e.target.value));
      setDraft({ key, text: e.target.value });
      if (e.target.value && inRange(key, value)) change(key, value);
    },
  });
  const round = "h-11 w-11 shrink-0 cursor-pointer rounded-full bg-field text-xl font-medium hover:bg-white/10";

  return (
    <div role="group" aria-label="Daily target">
      <p className="text-xs text-muted">{forClient ? "Daily target" : "Your daily target"}</p>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" aria-label={`${STEP} calories less`} onClick={() => step(-STEP)} className={round}>−</button>
        <label className="flex min-w-0 items-baseline gap-2">
          <input
            {...input("calories")}
            aria-label="Calories a day"
            className="w-28 min-w-0 rounded-xl border border-line bg-field px-2 py-1.5 text-center text-3xl font-bold tabular-nums-ui outline-none [appearance:textfield] focus:border-accent [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="text-muted">kcal</span>
        </label>
        <button type="button" aria-label={`${STEP} calories more`} onClick={() => step(STEP)} className={round}>+</button>
      </div>

      <p className="mt-3 text-sm text-muted">
        {!profile.targets ? (
          forClient ? "Calculated for this goal. Change it if you know better." : "This is our suggestion. Change it if you know what works for you."
        ) : (
          <>
            {own && !profile.targets.own && "Set by your coach. "}
            {forClient ? "The app calculated" : "We suggest"} {suggested.calories.toLocaleString()} kcal
            {difference !== 0 && ` (${forClient ? "this" : "yours"} is ${Math.abs(difference).toLocaleString()} ${difference < 0 ? "less" : "more"})`}.{" "}
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                onChange(undefined);
              }}
              className="cursor-pointer font-medium text-accent"
            >
              {forClient ? "Use it" : "Use our suggestion"}
            </button>
          </>
        )}
      </p>
      {now.calories < now.bmr && (
        <p role="status" className="mt-2 text-sm text-amber-300">
          {forClient
            ? `Too low: they burn ${now.bmr.toLocaleString()} kcal just resting.`
            : `This is less than your body burns at rest (${now.bmr.toLocaleString()} kcal). Please talk to a doctor before eating this little.`}
        </p>
      )}

      <div className="mt-4 grid grid-cols-3 gap-3">
        {MACROS.map(([key, label]) => (
          <Field key={key} label={label}>
            <input {...input(key)} className={INPUT} />
          </Field>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Change calories and we work out the rest. Change a macro and the calories follow.</p>
    </div>
  );
}
