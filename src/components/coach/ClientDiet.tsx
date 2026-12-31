"use client";

import { useMemo, useState } from "react";
import SavedPlans from "@/components/coach/SavedPlans";
import DailyTarget from "@/components/DailyTarget";
import DietSetup from "@/components/DietSetup";
import FoodPicker, { targetNote } from "@/components/FoodPicker";
import { CARD, Field, INPUT, PRIMARY } from "@/components/ui";
import { avoids } from "@/lib/clientAnswers";
import { sendDietPlan } from "@/lib/coach";
import { dietPlan, foodLabel } from "@/lib/dietDay";
import { addUp, bestFix, buildMeals, fitMeals, foodMacros, type MacroTargets, type PlanFood, type PlanMeal } from "@/lib/dietPlanEngine";
import { DEFAULT_DIET_PROFILE, computeBodyStats, type DietProfile } from "@/lib/dietProfile";
import { getDietValue, type CoachPlan } from "@/lib/dietStore";
import { splitCalories, type DietGoal } from "@/lib/nutritionTargets";
import { saveTemplate } from "@/lib/templates";

const GOALS: { id: DietGoal; label: string }[] = [
  { id: "cut", label: "Lose fat" },
  { id: "maintain", label: "Maintain" },
  { id: "bulk", label: "Build muscle" },
];
const MAX_FOODS = 60;

/** What the coach is working on. The client sees none of it until it's sent. */
type Draft = {
  profile: DietProfile;
  meals: PlanMeal[];
  note: string;
  locked: boolean;
};

const draftKey = (clientId: string) => `mesotrack_diet_draft:${clientId}`;
function readDraft(clientId: string): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey(clientId)) ?? "null") as Draft | null;
    return draft?.profile && Array.isArray(draft.meals) ? draft : null;
  } catch {
    return null;
  }
}
function keepDraft(clientId: string, draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(draftKey(clientId), JSON.stringify(draft));
    else localStorage.removeItem(draftKey(clientId));
  } catch {}
}

const targetsOf = (profile: DietProfile): MacroTargets => {
  const s = computeBodyStats(profile);
  return { kcal: Math.round(s.calories), p: Math.round(s.protein), c: Math.round(s.carbs), f: Math.round(s.fat) };
};

/** What the client has now, as the starting point for changes. */
function current(data: Record<string, unknown>): Draft | null {
  const profile = getDietValue(data, "profile");
  const diet = dietPlan(data);
  if (!profile || !diet) return null;
  return {
    profile: { ...DEFAULT_DIET_PROFILE, ...profile },
    meals: diet.plan.meals,
    note: diet.coach?.note ?? "",
    locked: diet.coach && !diet.coach.ended ? diet.coach.locked : true,
  };
}

export default function ClientDiet({ clientId, name, coachName, data, avoid, onSaved }: {
  clientId: string;
  name: string;
  coachName: string;
  data: Record<string, unknown>;
  /** Foods the client said they don't eat. */
  avoid: string;
  onSaved: () => Promise<void>;
}) {
  const [draft, setDraft] = useState(() => readDraft(clientId));
  const now = current(data);
  const shown = draft ?? now;
  const change = (next: Draft | null) => {
    setDraft(next);
    keepDraft(clientId, next);
  };

  if (!shown) {
    return (
      <section>
        <p className="mb-6 text-sm text-muted">
          {name} hasn&apos;t set up their diet yet. Fill in their details to start it for them, or ask them to open Diet.
        </p>
        <DietSetup
          initial={DEFAULT_DIET_PROFILE}
          onDetails={(profile) => change({ profile, meals: buildMeals(targetsOf(profile)), note: "", locked: true })}
        />
      </section>
    );
  }
  return (
    <Editor
      clientId={clientId} name={name} coachName={coachName} sent={getDietValue(data, "plan")} draft={shown}
      avoid={avoid} changed={Boolean(draft)} onChange={change} onDiscard={() => change(null)} onSaved={onSaved}
    />
  );
}

function Editor({ clientId, name, coachName, sent, draft, avoid, changed, onChange, onDiscard, onSaved }: {
  clientId: string;
  name: string;
  coachName: string;
  sent: CoachPlan | null;
  draft: Draft;
  avoid: string;
  changed: boolean;
  onChange: (next: Draft) => void;
  onDiscard: () => void;
  onSaved: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<{ meal: string; item?: string } | null>(null);
  const [status, setStatus] = useState("");
  const { profile, meals } = draft;
  const avoided = avoids(avoid);
  const targets = targetsOf(profile);
  const items = useMemo(() => meals.flatMap((m) => m.items), [meals]);
  const day = addUp(items.map(foodMacros));
  const note = targetNote(day, targets);
  const fix = note.ok ? null : bestFix(items, targets);
  const update = (patch: Partial<Draft>) => {
    setStatus("");
    onChange({ ...draft, ...patch });
  };
  const setMeal = (id: string, patch: Partial<PlanMeal>) => update({ meals: meals.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
  const setGrams = (id: string, grams: number) =>
    update({ meals: meals.map((m) => ({ ...m, items: m.items.map((it) => (it.id === id ? { ...it, grams } : it)) })) });

  function pickFood({ name, grams, per }: PlanFood, alsoFix: { id: string; to: number } | null) {
    if (!editing) return;
    const id = editing.item ?? crypto.randomUUID().slice(0, 8);
    update({
      meals: meals.map((m) => {
        let list = m.items.map((it) => (it.id === id ? { id, name, grams, per } : it.id === alsoFix?.id ? { ...it, grams: alsoFix.to } : it));
        if (!editing.item && m.id === editing.meal) list = [...list, { id, name, grams, per }];
        return { ...m, items: list };
      }),
    });
    setEditing(null);
  }

  const perKg = targets.p / profile.weightKg;
  const lowProtein = perKg < (profile.goal === "cut" ? 1.6 : 1.4) && targets.p * 4 < targets.kcal * 0.38;
  const balanced = splitCalories(targets.kcal, profile);

  async function send() {
    setStatus("sending");
    try {
      await sendDietPlan(clientId, profile, {
        meals: meals.filter((m) => m.items.length),
        note: draft.note.trim(),
        locked: draft.locked,
        coachName,
        targets,
        sentAt: new Date().toISOString(),
      });
      await onSaved();
      onDiscard();
      setStatus(`Sent. ${name} sees it in Diet.`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Couldn't send it.");
    }
  }

  const old = editing?.item ? items.find((it) => it.id === editing.item) : undefined;
  return (
    <div className="flex flex-col gap-6">
      <section className={`${CARD} flex flex-col gap-5`}>
        <Field label="Goal">
          <select
            value={profile.goal}
            onChange={(e) => update({ profile: { ...profile, goal: e.target.value as DietGoal, targets: undefined } })}
            className={INPUT}
          >
            {GOALS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </Field>
        <DailyTarget key={profile.goal} forClient profile={profile} onChange={(next) => update({ profile: { ...profile, targets: next } })} />
        {lowProtein && (
          <p role="status" className="text-sm text-amber-300">
            {targets.p}g protein is low for {profile.weightKg} kg.{" "}
            <button
              type="button"
              onClick={() => update({ profile: { ...profile, targets: { calories: targets.kcal, ...balanced } } })}
              className="cursor-pointer font-medium text-accent"
            >
              Use {balanced.protein}g protein, {balanced.carbs}g carbs, {balanced.fat}g fat
            </button>
          </p>
        )}
        <Details profile={profile} />
      </section>

      <div className="sticky top-0 z-10 -mx-4 border-b border-line bg-ink/95 px-4 py-3 backdrop-blur">
        <div className="flex items-start justify-between gap-4">
          <div role="status">
            <p className="text-2xl font-bold tracking-tight tabular-nums-ui">
              {Math.round(day.kcal).toLocaleString()}
              <span className="ml-2 text-sm font-normal tracking-normal text-muted">of {targets.kcal.toLocaleString()} kcal</span>
            </p>
            <p className="mt-0.5 text-sm tabular-nums-ui">
              <span className={note.ok ? "text-accent" : "text-amber-300"}>{note.text}</span>
              <span className="text-muted"> · {Math.round(day.p)}P · {Math.round(day.c)}C · {Math.round(day.f)}F</span>
            </p>
          </div>
          {!note.ok && items.length > 0 && (
            <button type="button" onClick={() => update({ meals: fitMeals(meals, targets) })} className="shrink-0 cursor-pointer rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-ink">
              Fit to target
            </button>
          )}
        </div>
        {fix && (
          <p className="mt-2 text-sm">
            Or make it {foodLabel({ name: fix.name, grams: fix.to })} instead of {fix.from}g in {meals.find((m) => m.items.some((it) => it.id === fix.id))?.title}.{" "}
            <button type="button" onClick={() => setGrams(fix.id, fix.to)} className="cursor-pointer font-semibold text-accent">Apply</button>
          </p>
        )}
      </div>

      {meals.map((meal) => (
        <section key={meal.id} aria-label={meal.title}>
          <div className="mb-2 flex items-center gap-3 px-1">
            <input
              aria-label="Meal name" maxLength={40} value={meal.title} onChange={(e) => setMeal(meal.id, { title: e.target.value })}
              className="min-w-0 flex-1 rounded-lg bg-transparent py-1 text-base font-semibold outline-none focus:bg-field focus:px-2"
            />
            <span className="shrink-0 text-xs text-muted tabular-nums-ui">{Math.round(addUp(meal.items.map(foodMacros)).kcal)} kcal</span>
          </div>
          <ul className="divide-y divide-line rounded-2xl bg-panel">
            {meal.items.map((it) => {
              const m = foodMacros(it);
              return (
                <li key={it.id} className="flex items-center">
                  <button type="button" onClick={() => setEditing({ meal: meal.id, item: it.id })} className="min-w-0 flex-1 cursor-pointer py-3 pl-5 text-left text-sm">
                    <span className="block">{foodLabel(it)}</span>
                    <span className="block text-xs text-muted tabular-nums-ui">
                      {Math.round(m.kcal)} kcal · {Math.round(m.p)}P · {Math.round(m.c)}C · {Math.round(m.f)}F
                    </span>
                    {avoided(it.name) && <span className="block text-xs text-amber-300">{name} doesn&apos;t eat this</span>}
                  </button>
                  <button
                    type="button" aria-label={`Remove ${it.name}`}
                    onClick={() => setMeal(meal.id, { items: meal.items.filter((o) => o.id !== it.id) })}
                    className="h-12 w-12 shrink-0 cursor-pointer text-lg text-muted hover:text-rose-300"
                  >
                    ×
                  </button>
                </li>
              );
            })}
            <li className="flex justify-between gap-4 px-5 text-sm font-medium">
              {items.length < MAX_FOODS && (
                <button type="button" onClick={() => setEditing({ meal: meal.id })} className="cursor-pointer py-3 text-accent">+ Add food</button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!meal.items.length || window.confirm(`Remove ${meal.title || "this meal"}?`)) update({ meals: meals.filter((m) => m.id !== meal.id) });
                }}
                className="ml-auto cursor-pointer py-3 font-normal text-muted hover:text-rose-300"
              >
                Remove meal
              </button>
            </li>
          </ul>
        </section>
      ))}
      {meals.length < 8 && (
        <button
          type="button"
          onClick={() => update({ meals: [...meals, { id: crypto.randomUUID().slice(0, 8), title: "New meal", items: [] }] })}
          className="cursor-pointer rounded-2xl border border-dashed border-line py-4 text-sm font-medium text-muted hover:text-fg"
        >
          + Add meal
        </button>
      )}
      <SavedPlans
        kind="diet"
        warning={`Use this plan for ${name}? The portions are changed to fit their calories. They won't see it until you send it.`}
        onSave={items.length ? (planName) => saveTemplate("diet", planName, { meals: meals.filter((m) => m.items.length) }) : null}
        onUse={async (saved) => {
          update({ meals: fitMeals(saved.data.meals, targets) });
          return true;
        }}
      />

      <section className={`${CARD} flex flex-col gap-4`}>
        <Field label={`Note to ${name} (optional)`}>
          <textarea rows={2} maxLength={500} value={draft.note} onChange={(e) => update({ note: e.target.value })} className={INPUT} />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" checked={draft.locked} onChange={(e) => update({ locked: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-accent" />
          <span>
            Lock this diet
            <span className="block text-xs text-muted">
              {draft.locked ? "Only you can change the foods, portions and target." : `${name} can swap foods and change the target.`}
            </span>
          </span>
        </label>
        <button type="button" disabled={status === "sending" || !items.length || (!changed && Boolean(sent) && !sent?.ended)} onClick={() => void send()} className={PRIMARY}>
          {status === "sending" ? "Sending..." : sent && !sent.ended ? "Send changes" : "Send to client"}
        </button>
        <div className="flex items-center justify-between gap-4 text-xs text-muted">
          <p role="status">
            {status && status !== "sending"
              ? status
              : changed
                ? `Not sent yet. ${name} can't see these changes.`
                : sent && !sent.ended
                  ? `Sent ${new Date(sent.sentAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.`
                  : `${name} is using the app's own meals.`}
          </p>
          {changed && (
            <button
              type="button" onClick={() => window.confirm("Discard the changes you haven't sent?") && onDiscard()}
              className="shrink-0 cursor-pointer font-medium hover:text-fg"
            >
              Discard changes
            </button>
          )}
        </div>
      </section>

      {editing && (
        <FoodPicker
          key={editing.item ?? editing.meal}
          old={old}
          day={items.filter((it) => it.id !== editing.item)}
          targets={targets}
          actions={[{ label: old ? "Change it" : "Add it", run: pickFood }]}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function Details({ profile }: { profile: DietProfile }) {
  const stats = computeBodyStats(profile);
  return (
    <p className="text-xs text-muted">
      {profile.weightKg} kg · {profile.feet}&apos;{profile.inches}&quot; · {profile.age} years · {stats.bodyFat}% body fat · burns about {stats.tdee.toLocaleString()} kcal a day
    </p>
  );
}
