"use client";

import { useState } from "react";
import AboutClient from "@/components/coach/AboutClient";
import ExerciseTip from "@/components/coach/ExerciseTip";
import SavedPlans from "@/components/coach/SavedPlans";
import ExerciseNameInput from "@/components/workout/ExerciseNameInput";
import SavingNote from "@/components/workout/SavingNote";
import Programs from "@/components/workout/Programs";
import { LoadError } from "@/components/ui";
import type { ClientAnswers } from "@/lib/clientAnswers";
import { saveTemplate, toTemplate } from "@/lib/templates";
import { useWorkoutPlan } from "@/lib/useWorkoutPlan";
import { DAY_LABELS, SET_TYPES, SPLITS, setType, splitOf, type PrescribedSet, type SetType } from "@/lib/workoutLog";

const LIST_ID = "client-exercise-names";
const GRID = "grid grid-cols-[6.25rem_1fr_1fr_1fr_1.5rem] items-center gap-1.5";
const CELL =
  "w-full min-w-0 rounded-lg bg-field px-1.5 py-2.5 text-center text-base text-fg outline-none placeholder:text-muted/60 focus:ring-1 focus:ring-accent tabular-nums-ui sm:text-sm";

/** A coach's view of one client's weekly plan. Every change saves straight away. */
export default function PlanEditor({ clientId, name: client, answers, startDay }: {
  clientId: string;
  name: string;
  answers: ClientAnswers | null | undefined;
  startDay?: number;
}) {
  const { plan, error, load, saving, actions } = useWorkoutPlan(clientId);
  const [dayIndex, setDayIndex] = useState(() => startDay ?? new Date().getDay());
  const [tipFor, setTipFor] = useState("");
  const [adding, setAdding] = useState(false);

  if (!plan) return error ? <LoadError message={error} onRetry={() => void load()} /> : <p className="text-sm text-muted">Loading...</p>;
  const day = plan.days.find((d) => d.day_index === dayIndex);
  const split = splitOf(day?.title);

  return (
    <div className="flex flex-col gap-4">
      <SavingNote show={saving} />
      <AboutClient answers={answers} name={client} part="workout" />
      {error && <LoadError message={error} onRetry={() => void load()} />}
      <div className="grid grid-cols-7 gap-1">
        {DAY_LABELS.map((label, i) => {
          const slots = plan.days.find((d) => d.day_index === i)?.routine_slots ?? [];
          const news = slots.some((s) => s.client_note_new);
          return (
            <button
              key={label}
              type="button"
              aria-pressed={i === dayIndex}
              onClick={() => {
                setDayIndex(i);
                setAdding(false);
              }}
              className={`cursor-pointer rounded-xl py-2.5 text-xs font-medium ${i === dayIndex ? "bg-panel text-fg" : "text-muted hover:text-fg"}`}
            >
              {label}
              <span aria-hidden="true" className={`mx-auto mt-1.5 block h-1.5 w-1.5 rounded-full ${news ? "bg-amber-300" : slots.length ? "bg-accent" : "bg-field"}`} />
              {news && <span className="sr-only">, new note</span>}
            </button>
          );
        })}
      </div>

      {day && (
        <>
          <select
            aria-label="Workout for this day"
            value={split}
            onChange={(e) => actions.setSplit(day, e.target.value)}
            className="w-full cursor-pointer rounded-2xl bg-panel px-4 py-4 text-xl font-bold text-fg outline-none"
          >
            {!split && <option value="">{day.title || "Choose workout"}</option>}
            {SPLITS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <datalist id={LIST_ID}>
            {plan.exercises.map((e) => (
              <option key={e.id} value={e.name} />
            ))}
          </datalist>

          {day.routine_slots.map((slot) => {
            const name = plan.exercises.find((e) => e.id === slot.exercise_id)?.name ?? "";
            return (
              <section key={slot.id} aria-label={name} className="rounded-2xl bg-panel px-4 pb-1 pt-4">
                <ExerciseNameInput
                  key={name}
                  name={name}
                  listId={LIST_ID}
                  onSubmit={(next) => actions.changeExercise(slot, next)}
                  className="w-full rounded-lg bg-transparent py-1 text-lg font-semibold text-fg outline-none focus:bg-field focus:px-2"
                />
                <ExerciseTip slot={slot} name={name} client={client} actions={actions} open={tipFor === slot.id} onClose={() => setTipFor("")} />
                <div aria-hidden="true" className={`${GRID} mb-1.5 mt-2 text-center text-[11px] text-muted`}>
                  <span>Set</span>
                  <span>Reps</span>
                  <span>RIR</span>
                  <span>Kg</span>
                </div>
                <ul className="flex flex-col gap-2">
                  {slot.prescribed_sets.map((set) => (
                    <PlanSet
                      key={set.id}
                      set={set}
                      onUpdate={(patch) => actions.updateSet(set.id, patch)}
                      onDelete={() => void actions.deleteSet(slot, set.id)}
                    />
                  ))}
                </ul>
                <div className="mt-2 flex gap-5 text-sm font-medium">
                  <button type="button" onClick={() => actions.addSet(slot, "WK")} className="cursor-pointer py-3">+ Set</button>
                  <button type="button" onClick={() => actions.addSet(slot, "D")} className="cursor-pointer py-3 text-accent">+ Drop set</button>
                  <button type="button" aria-label={`Tip for ${name}`} onClick={() => setTipFor(slot.id)} className="cursor-pointer py-3 text-muted hover:text-fg">
                    {slot.cue_override || slot.video_url ? "Edit tip" : "+ Tip"}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => {
                      if (window.confirm(`Remove ${name || "this exercise"} from this day?`)) actions.deleteExercise(slot);
                    }}
                    className="ml-auto cursor-pointer py-3 font-normal text-muted hover:text-rose-300"
                  >
                    Remove
                  </button>
                </div>
              </section>
            );
          })}

          {adding ? (
            <ExerciseNameInput
              name=""
              listId={LIST_ID}
              autoFocus
              onSubmit={(name) => {
                setAdding(false);
                actions.addExercise(day, name);
              }}
              onCancel={() => setAdding(false)}
              className="w-full rounded-2xl bg-panel px-5 py-4 text-base font-semibold text-fg outline-none ring-1 ring-accent"
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="cursor-pointer rounded-2xl border border-dashed border-line py-4 text-sm font-medium text-muted hover:text-fg"
            >
              + Add exercise
            </button>
          )}
        </>
      )}
      <SavedPlans
        kind="workout"
        warning={`Use this plan for ${client}? It replaces every exercise in their current weekly plan. Finished workouts are kept.`}
        onSave={plan.days.some((d) => d.routine_slots.length) ? (name) => saveTemplate("workout", name, toTemplate(plan.days, plan.exercises)) : null}
        onUse={(saved) => actions.applyTemplate(saved.id)}
      />
      <Programs isNew={false} onPick={actions.applyProgram} />
    </div>
  );
}

function PlanSet({
  set,
  onUpdate,
  onDelete,
}: {
  set: PrescribedSet;
  onUpdate: (patch: Partial<PrescribedSet>) => void;
  onDelete: () => void;
}) {
  const savedReps = `${set.target_reps_min}-${set.target_reps_max}`;
  const [reps, setReps] = useState(savedReps);
  const [rir, setRir] = useState(String(set.target_rir ?? ""));
  const [load, setLoad] = useState(String(set.target_load ?? ""));
  const n = set.set_number;

  function saveReps() {
    // "8-12", "8 to 12" or just "10".
    const [min, max = min] = (reps.match(/\d+/g) ?? []).map(Number);
    if (!min || max > 100) return setReps(savedReps);
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    setReps(`${lo}-${hi}`);
    if (lo !== set.target_reps_min || hi !== set.target_reps_max) onUpdate({ target_reps_min: lo, target_reps_max: hi });
  }
  function saveNumber(key: "target_rir" | "target_load", text: string, max: number) {
    const value = text.trim() === "" ? null : Math.min(max, Math.max(0, Number(text) || 0));
    if (value !== set[key]) onUpdate({ [key]: key === "target_rir" && value !== null ? Math.round(value) : value });
  }

  return (
    <li className={GRID}>
      <select
        aria-label={`Set ${n} type`}
        value={setType(set)}
        onChange={(e) => onUpdate({ set_type: e.target.value as SetType })}
        className="w-full cursor-pointer rounded-lg bg-field px-1.5 py-2.5 text-sm text-fg outline-none"
      >
        {SET_TYPES.map((t) => (
          <option key={t.id} value={t.id}>{n}. {t.label.replace(/ (set|reps)$/, "")}</option>
        ))}
      </select>
      <input aria-label={`Set ${n} rep range`} value={reps} onChange={(e) => setReps(e.target.value)} onBlur={saveReps} className={CELL} />
      <input
        type="number" inputMode="numeric" min={0} max={10} aria-label={`Set ${n} target RIR`} placeholder="–"
        value={rir} onChange={(e) => setRir(e.target.value)} onBlur={() => saveNumber("target_rir", rir, 10)} className={CELL}
      />
      <input
        type="number" inputMode="decimal" min={0} step="0.5" aria-label={`Set ${n} target weight in kg`} placeholder="–"
        value={load} onChange={(e) => setLoad(e.target.value)} onBlur={() => saveNumber("target_load", load, 1000)} className={CELL}
      />
      <button type="button" aria-label={`Delete set ${n}`} onClick={onDelete} className="h-11 cursor-pointer text-lg text-muted hover:text-rose-300">×</button>
    </li>
  );
}
