"use client";

import { useState } from "react";
import { INPUT, PRIMARY, QUICK } from "@/components/ui";
import { usualFits, type ExtraFood, type UsualMeal } from "@/lib/dietStore";

const MAX_MEALS = 8;
const MAX_IN_MEAL = 10;
const kcal = (foods: ExtraFood[]) => Math.round(foods.reduce((sum, f) => sum + f.kcal, 0)).toLocaleString();

/** One-tap buttons for a whole meal: yesterday's, or one saved under a name. */
export default function UsualMeals({
  foods,
  usual,
  yesterday,
  sameAs,
  room,
  onAdd,
  onUsual,
}: {
  /** Added so far today, to make a usual meal from. */
  foods: ExtraFood[];
  usual: UsualMeal[];
  yesterday: ExtraFood[];
  sameAs: string;
  /** How many more foods fit in this day. */
  room: number;
  onAdd: (foods: ExtraFood[]) => void;
  onUsual: (next: UsualMeal[]) => void;
}) {
  const [mode, setMode] = useState<"" | "save" | "remove">("");

  if (mode === "save") {
    return <SaveMeal foods={foods} usual={usual} onSave={(next) => { onUsual(next); setMode(""); }} onClose={() => setMode("")} />;
  }

  const removing = mode === "remove" && usual.length > 0;
  const link = "cursor-pointer py-2 text-sm font-medium";
  return (
    <div className="flex flex-col gap-1">
      {(usual.length > 0 || yesterday.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {yesterday.length > 0 && !removing && (
            <button type="button" aria-label={`Other food: ${sameAs.toLowerCase()}`} disabled={yesterday.length > room} onClick={() => onAdd(yesterday)} className={QUICK}>
              {sameAs} <span className="font-normal text-muted">{kcal(yesterday)} kcal</span>
            </button>
          )}
          {usual.map((meal) => (
            <button
              key={meal.name}
              type="button"
              aria-label={`${removing ? "Remove" : "Add"} ${meal.name}`}
              disabled={!removing && meal.foods.length > room}
              onClick={() => (removing ? onUsual(usual.filter((m) => m !== meal)) : onAdd(meal.foods))}
              className={`${QUICK} break-words disabled:opacity-40`}
            >
              <span aria-hidden="true" className={removing ? "text-rose-300" : "text-accent"}>{removing ? "×" : "+"}</span> {meal.name}{" "}
              <span className="font-normal text-muted">{kcal(meal.foods)} kcal</span>
            </button>
          ))}
        </div>
      )}
      {(foods.length > 0 || usual.length > 0) && (
        <div className="flex justify-between gap-4 px-1">
          {foods.length > 0 && !removing ? (
            <button type="button" onClick={() => setMode("save")} className={`${link} text-accent`}>Save as a usual meal</button>
          ) : <span />}
          {usual.length > 0 && (
            <button type="button" onClick={() => setMode(removing ? "" : "remove")} className={`${link} text-muted hover:text-fg`}>
              {removing ? "Done" : "Edit usual meals"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function SaveMeal({ foods, usual, onSave, onClose }: { foods: ExtraFood[]; usual: UsualMeal[]; onSave: (next: UsualMeal[]) => void; onClose: () => void }) {
  const [name, setName] = useState("");
  const [left, setLeft] = useState<number[]>([]);
  const [problem, setProblem] = useState("");
  const chosen = foods.filter((_, i) => !left.includes(i));

  function save() {
    const meal = { name: name.trim(), foods: chosen };
    // The same name again replaces the old one.
    const next = [meal, ...usual.filter((m) => m.name.toLowerCase() !== meal.name.toLowerCase())];
    if (chosen.length > MAX_IN_MEAL) return setProblem(`A usual meal can have up to ${MAX_IN_MEAL} foods.`);
    if (next.length > MAX_MEALS || !usualFits(next)) return setProblem("You have no room for more usual meals. Remove one first.");
    onSave(next);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="rounded-2xl bg-panel p-4"
    >
      <p className="font-medium">Save as a usual meal</p>
      <p className="mt-1 text-sm text-muted">Next time, add it all in one tap.</p>
      <ul className="my-3">
        {foods.map((food, i) => (
          <li key={i}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={!left.includes(i)}
                onChange={() => setLeft(left.includes(i) ? left.filter((x) => x !== i) : [...left, i])}
                className="h-5 w-5 shrink-0 accent-accent"
              />
              <span className="min-w-0 flex-1">{food.name}</span>
              <span className="text-xs text-muted tabular-nums-ui">{food.kcal} kcal</span>
            </label>
          </li>
        ))}
      </ul>
      <input
        required maxLength={30} pattern=".*\S.*" autoFocus aria-label="Name of the meal" placeholder="My lunch"
        value={name} onChange={(e) => setName(e.target.value)} className={INPUT}
      />
      {problem && <p role="alert" className="mt-2 text-sm text-rose-300">{problem}</p>}
      <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
        <button type="button" onClick={onClose} className="cursor-pointer px-4 text-sm font-medium text-muted hover:text-fg">Cancel</button>
        <button type="submit" disabled={!chosen.length} className={PRIMARY}>Save</button>
      </div>
    </form>
  );
}
