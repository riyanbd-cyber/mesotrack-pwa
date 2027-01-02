"use client";

import { useState } from "react";
import Counter from "@/components/Counter";
import { howMuch } from "@/components/FoodLog";
import PlateSheet from "@/components/PlateSheet";
import { INPUT } from "@/components/ui";
import { amountOf, withAmount, withMacros } from "@/lib/cheatMeals";
import { addUp } from "@/lib/dietPlanEngine";
import type { ExtraFood } from "@/lib/dietStore";
import { EXTRA } from "@/lib/foodRequests";

const MACROS = [["p", "Protein"], ["c", "Carbs"], ["f", "Fat"]] as const;
const LINK = "min-h-11 cursor-pointer text-sm font-medium";

/** The foods of a cheat meal, with macros the coach can change. Calories follow by themselves. */
export default function FoodEditor({ foods, onChange }: { foods: ExtraFood[]; onChange: (foods: ExtraFood[]) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const total = addUp(foods);
  const put = (i: number, food: ExtraFood) => onChange(foods.map((f, at) => (at === i ? food : f)));

  return (
    <div>
      <ul className="divide-y divide-line">
        {foods.map((food, i) => {
          const amount = amountOf(food);
          return (
            <li key={i} className="py-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <span className="min-w-0">
                  {food.name || "New food"}
                  <span className="mt-0.5 block text-xs text-muted tabular-nums-ui">
                    {[howMuch(food), `${food.kcal} kcal`, `${Math.round(food.p)}P`, `${Math.round(food.c)}C`, `${Math.round(food.f)}F`].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <button type="button" aria-label={`${open === i ? "Close" : "Change"} ${food.name || "new food"}`} aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className={`-my-2.5 shrink-0 text-accent ${LINK}`}>
                  {open === i ? "Done" : "Change"}
                </button>
              </div>
              {open === i && (
                <div className="mt-3 flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5 text-xs text-muted">
                    Food
                    <input maxLength={100} value={food.name} onChange={(e) => put(i, { ...food, name: e.target.value })} className={INPUT} />
                  </label>
                  {amount && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0 text-xs text-muted">How much, in {amount.unit === "g" ? "grams" : amount.unit}</span>
                      <Counter
                        label={`${food.name}, how much`} value={amount.count}
                        onLess={() => put(i, withAmount(food, Math.max(amount.step, amount.count - amount.step)))}
                        onMore={() => put(i, withAmount(food, amount.count + amount.step))}
                        onType={(n) => n <= 5000 && put(i, withAmount(food, n))}
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2">
                    {MACROS.map(([key, label]) => (
                      <Grams key={key} label={label} value={food[key]} onType={(n) => put(i, withMacros(food, { [key]: n }))} />
                    ))}
                  </div>
                  <p className="text-xs text-muted tabular-nums-ui">That makes <span className="font-semibold text-fg">{food.kcal} kcal</span>.</p>
                  <button
                    type="button" className={`self-start text-muted hover:text-rose-300 ${LINK}`}
                    onClick={() => {
                      onChange(foods.filter((_, at) => at !== i));
                      setOpen(null);
                    }}
                  >
                    Remove this food
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {foods.length < 20 && (
        <div className="flex flex-wrap gap-x-5">
          <button type="button" onClick={() => setAdding(true)} className={`${LINK} text-accent`}>+ Add a food</button>
          <button
            type="button" className={`${LINK} text-muted hover:text-fg`}
            onClick={() => {
              onChange([...foods, { name: "", kcal: 0, p: 0, c: 0, f: 0 }]);
              setOpen(foods.length);
            }}
          >
            + Type the macros
          </button>
        </div>
      )}
      <p className="mt-1 border-t border-line pt-3 text-sm font-semibold tabular-nums-ui">
        {Math.round(total.kcal).toLocaleString()} kcal
        <span className="font-normal text-muted"> · {Math.round(total.p)}g protein · {Math.round(total.c)}g carbs · {Math.round(total.f)}g fat</span>
      </p>
      {adding && (
        <PlateSheet
          meals={[]} startAt={EXTRA} usual={[]} heading="Add a food" noPhoto
          onSave={(_, added) => {
            onChange([...foods, ...added].slice(0, 20));
            setAdding(false);
            return undefined;
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
}

function Grams({ label, value, onType }: { label: string; value: number; onType: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <label className="flex flex-col gap-1.5 text-xs text-muted">
      {label} (g)
      <input
        type="number" inputMode="decimal" min={0} max={1000} step="any" value={text ?? value}
        onFocus={(e) => e.target.select()} onBlur={() => setText(null)}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (Number.isFinite(n) && n >= 0 && n <= 1000) onType(n);
        }}
        className={`${INPUT} tabular-nums-ui`}
      />
    </label>
  );
}
