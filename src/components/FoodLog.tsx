"use client";

import { useState } from "react";
import { Field, INPUT, PRIMARY } from "@/components/ui";
import { BD_FOOD_DB, type BdFoodItem } from "@/data/bdFoods";
import type { ExtraFood } from "@/lib/dietStore";

const MAX_FOODS = 40;
const round = (n: number) => Math.round(n * 10) / 10;

function portion(food: BdFoodItem, grams: number): ExtraFood {
  const x = grams / 100;
  return {
    name: food.name, grams,
    kcal: Math.round(food.kcalPer100 * x), p: round(food.pPer100 * x), c: round(food.cPer100 * x), f: round(food.fPer100 * x),
  };
}

/** Anything eaten outside the planned meals. */
export default function FoodLog({
  foods,
  recent,
  onChange,
}: {
  foods: ExtraFood[];
  recent: ExtraFood[];
  onChange: (next: ExtraFood[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const total = foods.reduce((sum, f) => sum + f.kcal, 0);

  function add(food: ExtraFood) {
    onChange([...foods, food]);
    setOpen(false);
  }

  return (
    <section aria-label="Other food">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-base font-semibold">Other food</h2>
        {foods.length > 0 && <span className="text-xs text-muted tabular-nums-ui">{Math.round(total)} kcal</span>}
      </div>
      <div className="divide-y divide-line rounded-2xl bg-panel">
        {foods.map((food, i) => (
          <div key={i} className="flex items-center gap-3 py-3 pl-4 pr-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm">{food.grams ? `${food.grams}g ` : ""}{food.name}</p>
              <p className="mt-0.5 text-xs text-muted tabular-nums-ui">
                {food.kcal} kcal · {Math.round(food.p)}P · {Math.round(food.c)}C · {Math.round(food.f)}F
              </p>
            </div>
            <button
              type="button"
              aria-label={`Remove ${food.name}`}
              onClick={() => onChange(foods.filter((_, j) => j !== i))}
              className="h-10 w-10 cursor-pointer text-lg text-muted hover:text-rose-300"
            >
              ×
            </button>
          </div>
        ))}
        {open ? (
          <AddFood recent={recent} onAdd={add} onClose={() => setOpen(false)} />
        ) : foods.length < MAX_FOODS && (
          <button type="button" onClick={() => setOpen(true)} className="w-full cursor-pointer py-4 text-sm font-medium text-muted hover:text-fg">
            + Add food
          </button>
        )}
      </div>
    </section>
  );
}

function AddFood({ recent, onAdd, onClose }: { recent: ExtraFood[]; onAdd: (food: ExtraFood) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<BdFoodItem | null>(null);
  const [custom, setCustom] = useState(false);
  const [grams, setGrams] = useState("");

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length ? BD_FOOD_DB.filter((f) => words.every((w) => f.name.toLowerCase().includes(w))).slice(0, 8) : [];

  if (custom) return <CustomFood name={query.trim()} onAdd={onAdd} onClose={() => setCustom(false)} />;

  if (picked) {
    const amount = Math.min(5000, Math.max(0, Number(grams) || 0));
    const preview = portion(picked, amount);
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (amount) onAdd(preview);
        }}
        className="flex flex-col gap-4 p-4"
      >
        <p className="font-medium">{picked.name}</p>
        <Field label="How much? (grams)">
          <input
            type="number" inputMode="decimal" min={1} max={5000} step="any" required autoFocus
            value={grams} onChange={(e) => setGrams(e.target.value)} onFocus={(e) => e.target.select()} className={INPUT}
          />
        </Field>
        <p className="text-sm text-muted tabular-nums-ui">
          {preview.kcal} kcal · {Math.round(preview.p)}P · {Math.round(preview.c)}C · {Math.round(preview.f)}F
        </p>
        <Buttons onBack={() => setPicked(null)} />
      </form>
    );
  }

  const row = "flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg px-2 py-3 text-left text-sm hover:bg-field";
  return (
    <div className="p-4">
      <input
        type="search" aria-label="Search foods" placeholder="Search rice, egg, mango..." autoFocus
        value={query} onChange={(e) => setQuery(e.target.value)} className={INPUT}
      />
      {!words.length && recent.length > 0 && (
        <>
          <p className="mb-1 mt-4 px-2 text-xs text-muted">Add again</p>
          {recent.map((food) => (
            <button key={food.name} type="button" onClick={() => onAdd(food)} className={row}>
              <span>{food.grams ? `${food.grams}g ` : ""}{food.name}</span>
              <span className="shrink-0 text-xs text-muted">{food.kcal} kcal</span>
            </button>
          ))}
        </>
      )}
      {matches.length > 0 && (
        <div className="mt-2">
          {matches.map((food) => (
            <button
              key={food.id} type="button" className={row}
              onClick={() => {
                setPicked(food);
                setGrams(String(food.defaultGrams));
              }}
            >
              <span>{food.name}</span>
              <span className="shrink-0 text-xs text-muted">{food.kcalPer100} kcal / 100g</span>
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 flex justify-between text-sm font-medium">
        <button type="button" onClick={() => setCustom(true)} className="cursor-pointer px-2 py-2 text-accent">
          {words.length && !matches.length ? `Not found. Add "${query.trim()}" yourself` : "Type in my own food"}
        </button>
        <button type="button" onClick={onClose} className="cursor-pointer px-2 py-2 text-muted hover:text-fg">Cancel</button>
      </div>
    </div>
  );
}

function CustomFood({ name: startName, onAdd, onClose }: { name: string; onAdd: (food: ExtraFood) => void; onClose: () => void }) {
  const [name, setName] = useState(startName);
  const [values, setValues] = useState({ kcal: "", p: "", c: "", f: "" });
  const fields = [["kcal", "Calories"], ["p", "Protein (g)"], ["c", "Carbs (g)"], ["f", "Fat (g)"]] as const;
  const num = (text: string) => Math.max(0, Number(text) || 0);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAdd({ name: name.trim(), kcal: num(values.kcal), p: num(values.p), c: num(values.c), f: num(values.f) });
      }}
      className="flex flex-col gap-4 p-4"
    >
      <Field label="Food">
        <input required maxLength={60} pattern=".*\S.*" autoFocus value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {fields.map(([key, label]) => (
          <Field key={key} label={label}>
            <input
              type="number" inputMode="decimal" min={0} max={9999} step="any" required={key === "kcal"}
              value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} className={INPUT}
            />
          </Field>
        ))}
      </div>
      <Buttons onBack={onClose} />
    </form>
  );
}

function Buttons({ onBack }: { onBack: () => void }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-2">
      <button type="button" onClick={onBack} className="cursor-pointer px-4 text-sm font-medium text-muted hover:text-fg">Back</button>
      <button type="submit" className={PRIMARY}>Add</button>
    </div>
  );
}
