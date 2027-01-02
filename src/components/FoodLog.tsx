"use client";

import { useEffect, useState } from "react";
import { Field, INPUT, PRIMARY } from "@/components/ui";
import UsualMeals from "@/components/UsualMeals";
import type { ExtraFood, UsualMeal } from "@/lib/dietStore";
import { BD_LIST, foodUnits, loadFoods, searchFoods, type Food, type Unit } from "@/lib/foods";

const MAX_FOODS = 40;
const round = (n: number) => Math.round(n * 10) / 10;

function portion(food: Food, amount: number, unit: Unit): ExtraFood {
  const grams = amount * unit.grams;
  const x = grams / 100;
  return {
    name: food.name,
    grams: grams < 10 ? round(grams) : Math.round(grams),
    ...(unit.label !== "g" && { amount: unit.label === "ml" ? `${amount} ml` : `${amount} × ${unit.label}` }),
    kcal: Math.round(food.kcal * x), p: round(food.p * x), c: round(food.c * x), f: round(food.f * x),
  };
}

type Planned = { id: string; label: string };
/** Extra food, or the id of the planned food it was eaten instead of. */
type Place = { planned: Planned[]; instead: string; setInstead: (id: string) => void };

export const howMuch = (food: ExtraFood) => food.amount ?? (food.grams ? `${food.grams} g` : "");

/** Anything eaten outside the planned meals. */
export default function FoodLog({
  open,
  setOpen,
  foods,
  recent,
  before,
  sameAs,
  usual,
  onUsual,
  planned,
  onChange,
  onInstead,
}: {
  /** Whether the box for adding food is open. */
  open: boolean;
  setOpen: (open: boolean) => void;
  foods: ExtraFood[];
  recent: ExtraFood[];
  /** Other food from the day before, and what to call that day. */
  before: ExtraFood[];
  sameAs: string;
  usual: UsualMeal[];
  /** Saves the list of usual meals. */
  onUsual: (next: UsualMeal[]) => void;
  /** Planned foods that aren't eaten yet. */
  planned: Planned[];
  onChange: (next: ExtraFood[]) => void;
  /** Eaten in place of a planned food. */
  onInstead: (plannedId: string, food: ExtraFood) => void;
}) {
  const [instead, setInstead] = useState("");
  const total = foods.reduce((sum, f) => sum + f.kcal, 0);

  function add(...added: ExtraFood[]) {
    if (instead && added.length === 1) onInstead(instead, added[0]);
    else onChange([...foods, ...added].slice(0, MAX_FOODS));
    setInstead("");
    setOpen(false);
  }

  const quick = (
    <UsualMeals
      foods={foods}
      usual={usual}
      yesterday={foods.length ? [] : before}
      sameAs={sameAs}
      room={MAX_FOODS - foods.length}
      onAdd={(added) => {
        onChange([...foods, ...added]);
        setOpen(false);
      }}
      onUsual={onUsual}
    />
  );

  return (
    <section id="other-food" aria-label="Other food" className="scroll-mt-4">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-base font-semibold">Other food</h2>
        {foods.length > 0 && <span className="text-xs text-muted tabular-nums-ui">{Math.round(total)} kcal</span>}
      </div>
      {open && <div className="mb-3">{quick}</div>}
      <div className="divide-y divide-line rounded-2xl bg-panel">
        {foods.map((food, i) => (
          <div key={i} className="flex items-center gap-3 py-3 pl-4 pr-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm">{food.name}</p>
              <p className="mt-0.5 text-xs text-muted tabular-nums-ui">
                {howMuch(food) && `${howMuch(food)} · `}{food.oil ? `${food.oil} ml oil · ` : ""}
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
          <AddFood recent={recent} place={{ planned, instead, setInstead }} onAdd={add} onClose={() => { setInstead(""); setOpen(false); }} />
        ) : foods.length < MAX_FOODS && (
          <button type="button" onClick={() => setOpen(true)} className="w-full cursor-pointer py-4 text-sm font-medium text-muted hover:text-fg">
            + Add food
          </button>
        )}
      </div>
      {!open && <div className="mt-3">{quick}</div>}
    </section>
  );
}

function AddFood({ recent, place, onAdd, onClose }: { recent: ExtraFood[]; place: Place; onAdd: (...foods: ExtraFood[]) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Food | null>(null);
  const [custom, setCustom] = useState(false);
  const [foods, setFoods] = useState(BD_LIST);
  const [list, setList] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let gone = false;
    loadFoods().then(
      (all) => {
        if (gone) return;
        setFoods(all);
        setList("ready");
      },
      () => !gone && setList("failed")
    );
    return () => {
      gone = true;
    };
  }, []);

  const typed = query.trim();
  const matches = searchFoods(foods, typed);

  if (custom) return <CustomFood name={typed} place={place} onAdd={onAdd} onClose={() => { place.setInstead(""); setCustom(false); }} />;

  if (picked) return <Portion food={picked} place={place} onAdd={onAdd} onBack={() => { place.setInstead(""); setPicked(null); }} />;

  const row = "flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg px-2 py-3 text-left text-sm hover:bg-field";
  return (
        <div className="p-4">
          <input
            type="search" aria-label="Search foods" placeholder="Search ভাত, dim, chicken curry..." autoFocus
            value={query} onChange={(e) => setQuery(e.target.value)} className={INPUT}
          />
          {!typed && recent.length > 0 && (
            <>
              <p className="mb-1 mt-4 px-2 text-xs text-muted">Add again</p>
              {recent.map((food) => (
                <button key={food.name} type="button" onClick={() => onAdd(food)} className={row}>
                  <span className="min-w-0">{food.name}</span>
                  <span className="shrink-0 text-right text-xs text-muted">
                    {food.kcal} kcal
                    <span className="block">{howMuch(food)}</span>
                  </span>
                </button>
              ))}
            </>
          )}
          {matches.length > 0 && (
            <div className="mt-2 max-h-96 overflow-y-auto">
              {matches.map((food) => {
                const [first] = foodUnits(food);
                const one = portion(food, first.label === "g" ? 100 : 1, first);
                return (
                  <button key={food.name} type="button" className={row} onClick={() => setPicked(food)}>
                    <span className="min-w-0">{food.name}</span>
                    <span className="shrink-0 text-right text-xs text-muted">
                      {one.kcal} kcal
                      <span className="block">{howMuch(one)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {typed && list !== "ready" && (
            <p role="status" className="mt-2 px-2 text-xs text-muted">
              {list === "loading" ? "Loading more foods..." : "Showing Bangladeshi foods only. Check your connection for the full list."}
            </p>
          )}
          <div className="mt-3 flex justify-between text-sm font-medium">
            <button type="button" onClick={() => setCustom(true)} className="cursor-pointer px-2 py-2 text-accent">
              {typed && !matches.length && list !== "loading" ? `Not found. Add "${typed}" yourself` : "Type in my own food"}
            </button>
            <button type="button" onClick={onClose} className="cursor-pointer px-2 py-2 text-muted hover:text-fg">Cancel</button>
          </div>
        </div>
  );
}

/** Pick an amount in grams, pieces, cups, spoons or ml. */
function Portion({ food, place, onAdd, onBack }: { food: Food; place: Place; onAdd: (food: ExtraFood) => void; onBack: () => void }) {
  const units = foodUnits(food);
  const [unit, setUnit] = useState(units[0]);
  const [text, setText] = useState(units[0].label === "g" ? "100" : "1");
  const amount = Math.max(0, Number(text) || 0);
  const tooMuch = amount * unit.grams > 5000;
  const preview = portion(food, amount, unit);

  /** Keeps the same portion when the unit changes: 1 medium banana becomes 118 g. */
  function changeUnit(label: string) {
    const next = units.find((u) => u.label === label) ?? units[0];
    const same = (amount * unit.grams) / next.grams;
    const small = next.label === "g" || next.label === "ml";
    setText(String(small ? Math.round(same) : Math.max(0.5, Math.round(same * 2) / 2)));
    setUnit(next);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (amount && !tooMuch) onAdd(preview);
      }}
      className="flex flex-col gap-4 p-4"
    >
      <div>
        <p className="font-medium">{food.name}</p>
        {food.approx && <p className="mt-1 text-xs text-muted">An estimate. Recipes and oil vary.</p>}
      </div>
      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <Field label="How much?">
          <input
            type="number" inputMode="decimal" min={0.1} step="any" required autoFocus
            value={text} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} className={INPUT}
          />
        </Field>
        <Field label="Measured in">
          <select value={unit.label} onChange={(e) => changeUnit(e.target.value)} className={INPUT}>
            {units.map((u) => (
              <option key={u.label} value={u.label}>
                {u.label === "g" ? "grams" : u.label === "ml" ? "ml" : `${u.label} (${u.grams} g)`}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {tooMuch ? (
        <p role="alert" className="text-sm text-rose-300">That&apos;s more than 5 kg. Please check the amount.</p>
      ) : (
        <p className="text-sm text-muted tabular-nums-ui">
          <span className="font-semibold text-fg">{preview.kcal} kcal</span> · {preview.p}g protein · {preview.c}g carbs · {preview.f}g fat
        </p>
      )}
      <PlaceField {...place} />
      <Buttons onBack={onBack} />
    </form>
  );
}

function CustomFood({ name: startName, place, onAdd, onClose }: { name: string; place: Place; onAdd: (food: ExtraFood) => void; onClose: () => void }) {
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
      <PlaceField {...place} />
      <Buttons onBack={onClose} />
    </form>
  );
}

function PlaceField({ planned, instead, setInstead }: Place) {
  if (!planned.length) return null;
  return (
    <Field label="Extra, or instead of something?">
      <select value={instead} onChange={(e) => setInstead(e.target.value)} className={INPUT}>
        <option value="">Extra food</option>
        {planned.map((p) => <option key={p.id} value={p.id}>Instead of {p.label}</option>)}
      </select>
    </Field>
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
