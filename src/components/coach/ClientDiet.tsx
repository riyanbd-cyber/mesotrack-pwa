"use client";

import { useState } from "react";
import { CARD, Field, INPUT, PRIMARY } from "@/components/ui";
import { saveClientTargets } from "@/lib/coach";
import { DEFAULT_DIET_PROFILE, computeBodyStats, type DietProfile } from "@/lib/dietProfile";
import type { DietGoal } from "@/lib/nutritionTargets";

const GOALS: { id: DietGoal; label: string }[] = [
  { id: "cut", label: "Lose fat" },
  { id: "maintain", label: "Maintain" },
  { id: "bulk", label: "Build muscle" },
];

export default function ClientDiet({
  clientId,
  profile,
  onSaved,
}: {
  clientId: string;
  profile?: DietProfile;
  onSaved: () => Promise<void>;
}) {
  if (!profile) {
    return <p className="text-sm text-muted">This client hasn&apos;t set up their diet yet. Ask them to open the Diet page once.</p>;
  }
  return <Editor clientId={clientId} profile={{ ...DEFAULT_DIET_PROFILE, ...profile }} onSaved={onSaved} />;
}

function Editor({ clientId, profile, onSaved }: { clientId: string; profile: DietProfile; onSaved: () => Promise<void> }) {
  const stats = computeBodyStats(profile);
  const [goal, setGoal] = useState(profile.goal);
  const [protein, setProtein] = useState(String(stats.protein));
  const [carbs, setCarbs] = useState(String(stats.carbs));
  const [fat, setFat] = useState(String(stats.fat));
  const [custom, setCustom] = useState(Boolean(profile.targets));
  const [status, setStatus] = useState("");
  const grams = [protein, carbs, fat].map((v) => Math.max(0, Math.round(Number(v) || 0)));
  const calories = custom ? grams[0] * 4 + grams[1] * 4 + grams[2] * 9 : computeBodyStats({ ...profile, goal, targets: undefined }).calories;

  function resetTo(nextGoal: DietGoal) {
    const next = computeBodyStats({ ...profile, goal: nextGoal, targets: undefined });
    setGoal(nextGoal);
    setProtein(String(next.protein));
    setCarbs(String(next.carbs));
    setFat(String(next.fat));
    setCustom(false);
    setStatus("");
  }
  const edit = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    set(e.target.value);
    setCustom(true);
    setStatus("");
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    try {
      await saveClientTargets(clientId, {
        goal,
        targets: custom ? { calories, protein: grams[0], carbs: grams[1], fat: grams[2] } : undefined,
      });
      await onSaved();
      setStatus("Saved. Your client sees it next time they open Diet.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't save.");
    }
  }

  return (
    <form onSubmit={submit} className={`${CARD} flex flex-col gap-5`}>
      <div>
        <p className="text-sm text-muted">Daily target</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">
          {calories.toLocaleString()} <span className="text-base font-normal text-muted">kcal</span>
        </p>
        <p className="mt-1 text-sm text-muted">
          {profile.weightKg} kg · {profile.feet}&apos;{profile.inches}&quot; · {stats.bodyFat}% body fat · burns about {stats.tdee.toLocaleString()} kcal
        </p>
      </div>
      <Field label="Goal">
        <select value={goal} onChange={(e) => resetTo(e.target.value as DietGoal)} className={INPUT}>
          {GOALS.map((g) => (
            <option key={g.id} value={g.id}>{g.label}</option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Protein (g)">
          <input type="number" inputMode="numeric" min={20} max={500} required value={protein} onChange={edit(setProtein)} className={INPUT} />
        </Field>
        <Field label="Carbs (g)">
          <input type="number" inputMode="numeric" min={20} max={1000} required value={carbs} onChange={edit(setCarbs)} className={INPUT} />
        </Field>
        <Field label="Fat (g)">
          <input type="number" inputMode="numeric" min={20} max={300} required value={fat} onChange={edit(setFat)} className={INPUT} />
        </Field>
      </div>
      {custom && (
        <button type="button" onClick={() => resetTo(goal)} className="cursor-pointer self-start text-sm font-medium text-muted hover:text-fg">
          Use the calculated target
        </button>
      )}
      <button type="submit" disabled={status === "saving"} className={PRIMARY}>
        {status === "saving" ? "Saving..." : "Save target"}
      </button>
      {status && status !== "saving" && <p role="status" className="text-sm text-muted">{status}</p>}
    </form>
  );
}
