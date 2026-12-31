"use client";

import { useEffect, useMemo, useState } from "react";
import Sheet from "@/components/Sheet";
import { INPUT, PRIMARY, SECONDARY } from "@/components/ui";
import { foodLabel } from "@/lib/dietDay";
import { addUp, bestFix, easyGrams, foodMacros, gramStep, type Fix, type MacroTargets, type PlanFood, type PlanItem } from "@/lib/dietPlanEngine";
import { BD_LIST, loadFoods, searchFoods, type Food } from "@/lib/foods";
import { insteadOf, similarFoods } from "@/lib/similarFoods";

/** Calories this close to the target count as on target. */
export const NEAR = 100;
const PROTEIN_SHORT = 15;
const FIRST_IDEAS = ["Chicken breast, raw (skinless)", "Rui fish, raw", "Whole egg, raw", "White rice (cooked)", "Atta roti / chapati", "Thick dal (masoor/moong)", "Bottle gourd (lau)", "Banana (kola)", "Unsweetened curd / doi", "Almonds"];

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}`;
const asFood = (food: Food): PlanFood => ({
  name: food.name,
  per: [food.kcal, food.p, food.c, food.f],
  grams: easyGrams(food.units[0]?.grams && food.units[0].label !== "ml" ? food.units[0].grams : 100, food.name),
});

/** Says in words how a day compares with its target. */
export function targetNote(day: MacroTargets, targets: MacroTargets) {
  const over = Math.round(day.kcal) - targets.kcal;
  const short = targets.p - Math.round(day.p);
  if (Math.abs(over) > NEAR) return { ok: false, text: `${Math.abs(over).toLocaleString()} kcal ${over > 0 ? "over" : "under"} the target` };
  if (short > PROTEIN_SHORT) return { ok: false, text: `Protein is ${short}g short` };
  return { ok: true, text: "On target" };
}

/** Picks a food, instead of one in the plan or as a new one, and shows what it does to the day before anything is saved. */
export default function FoodPicker({ old, day, eaten = [], targets, actions, onClose }: {
  /** The food being replaced. Leave out to add one. */
  old?: PlanItem;
  /** Everything else in the day. */
  day: PlanItem[];
  /** Already eaten, so there is no point in suggesting another portion. */
  eaten?: PlanItem[];
  targets: MacroTargets;
  /** The last one is the main button. */
  actions: { label: string; run: (food: PlanFood, fix: Fix | null) => void }[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [foods, setFoods] = useState(BD_LIST);
  const [list, setList] = useState<"loading" | "ready" | "failed">("loading");
  const [picked, setPicked] = useState<PlanFood | null>(old ?? null);
  const [text, setText] = useState(old ? String(old.grams) : "");
  const [useFix, setUseFix] = useState(false);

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
  const ideas = useMemo(
    () => (old ? similarFoods(old) : FIRST_IDEAS.flatMap((name) => BD_LIST.filter((f) => f.name === name)).map(asFood)),
    [old]
  );
  const found = useMemo(() => searchFoods(foods, typed).map((f) => (old ? insteadOf(old, f) : asFood(f))), [foods, typed, old]);
  const options = typed ? found : ideas;

  const rest = useMemo(() => addUp([...day, ...eaten].map(foodMacros)), [day, eaten]);
  const before = addUp(old ? [rest, foodMacros(old)] : [rest]);
  const after = picked ? addUp([rest, foodMacros(picked)]) : before;
  const note = targetNote(after, targets);
  const grams = Number(text);
  const badAmount = Boolean(picked) && !(grams >= 1 && grams <= 3000);
  // Opens on the food that's there now, so its portion can be changed too.
  const unchanged = picked?.name === old?.name && picked?.grams === old?.grams;
  const fix = picked && !note.ok && !badAmount && !unchanged ? bestFix([...day, ...eaten, { ...picked, id: "new" }], targets, ["new", ...eaten.map((it) => it.id)]) : null;
  const fixing = fix && useFix ? fix : null;
  const shown = fixing ? fixing.day : after;
  const shownNote = targetNote(shown, targets);
  const oldKcal = old ? foodMacros(old).kcal : 0;

  function pick(food: PlanFood) {
    setPicked(food);
    setText(String(food.grams));
    setUseFix(false);
  }
  function amount(value: string) {
    setText(value);
    const n = Number(value);
    if (picked && n >= 1 && n <= 3000) setPicked({ ...picked, grams: n });
  }
  const step = (way: 1 | -1) => {
    if (!picked) return;
    const by = gramStep(way > 0 ? picked.grams : picked.grams - 1, picked.name);
    amount(String(Math.max(5, picked.grams + way * by)));
  };
  const unit = picked && foods.find((f) => f.name === picked.name)?.units.find((u) => u.label !== "ml");
  const round = "h-11 w-11 shrink-0 cursor-pointer rounded-full bg-field text-xl font-medium hover:bg-white/10";

  return (
    <Sheet
      title={old ? `Swap ${foodLabel(old)}` : "Add a food"}
      onClose={onClose}
      top={
        <div role="status" className="mt-1">
          <p className="text-2xl font-bold tracking-tight tabular-nums-ui">
            {picked && Math.round(before.kcal) !== Math.round(shown.kcal) && (
              <span className="font-normal text-muted">{Math.round(before.kcal).toLocaleString()} → </span>
            )}
            {Math.round(shown.kcal).toLocaleString()}
            <span className="ml-2 text-sm font-normal tracking-normal text-muted">of {targets.kcal.toLocaleString()} kcal a day</span>
          </p>
          <p className="mt-1 text-sm tabular-nums-ui">
            <span className={shownNote.ok ? "text-accent" : "text-amber-300"}>{shownNote.text}</span>
            <span className="text-muted"> · {Math.round(shown.p)} of {targets.p}g protein</span>
          </p>
        </div>
      }
      bottom={
        picked && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 text-sm">
                <span className="block font-medium">{picked.name}</span>
                <span className="text-xs text-muted tabular-nums-ui">
                  {Math.round(foodMacros(picked).kcal)} kcal
                  {unit && !badAmount && ` · about ${Math.round((picked.grams / unit.grams) * 2) / 2 || "less than half"} × ${unit.label}`}
                </span>
              </p>
              <div className="flex shrink-0 items-center gap-1.5">
                <button type="button" aria-label="Less" onClick={() => step(-1)} className={round}>−</button>
                <input
                  type="number" inputMode="numeric" min={1} max={3000} aria-label="Grams" aria-invalid={badAmount}
                  value={text} onChange={(e) => amount(e.target.value)} onFocus={(e) => e.target.select()}
                  className={`${INPUT} !w-16 px-1 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`}
                />
                <span className="text-sm text-muted">g</span>
                <button type="button" aria-label="More" onClick={() => step(1)} className={round}>+</button>
              </div>
            </div>
            {fix && (
              <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-field px-4 py-3 text-sm">
                <input type="checkbox" checked={useFix} onChange={(e) => setUseFix(e.target.checked)} className="h-5 w-5 shrink-0 accent-accent" />
                <span>
                  Also make {foodLabel({ name: fix.name, grams: fix.to })}
                  <span className="block text-xs text-muted tabular-nums-ui">
                    instead of {fix.from}g. The day becomes {Math.round(fix.day.kcal).toLocaleString()} kcal.
                  </span>
                </span>
              </label>
            )}
            {!unchanged && <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${actions.length}, 1fr)` }}>
              {actions.map((a, i) => (
                <button key={a.label} type="button" disabled={badAmount || unchanged} onClick={() => a.run(picked, fixing)} className={i === actions.length - 1 ? PRIMARY : SECONDARY}>
                  {a.label}
                </button>
              ))}
            </div>}
          </div>
        )
      }
    >
      <input
        type="search" aria-label="Search all foods" placeholder="Search all foods, like ভাত, dim, potol"
        value={query} onChange={(e) => setQuery(e.target.value)} className={INPUT}
      />
      {!typed && <p className="mb-1 mt-4 px-2 text-xs text-muted">{old ? "Similar foods" : "Common foods"}</p>}
      <ul className="mt-1">
        {options.map((food) => {
          const kcal = Math.round(foodMacros(food).kcal);
          const change = kcal - Math.round(oldKcal);
          const on = picked?.name === food.name;
          return (
            <li key={food.name}>
              <button
                type="button" aria-pressed={on} onClick={() => pick(food)}
                className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl px-2 py-3 text-left text-sm ${on ? "bg-accent/10" : "hover:bg-field"}`}
              >
                <span className="min-w-0">
                  {food.name}
                  <span className="block text-xs text-muted">{food.grams}g</span>
                </span>
                <span className="shrink-0 text-right text-xs text-muted tabular-nums-ui">
                  {kcal} kcal
                  {old && <span className={`block ${change > NEAR ? "text-amber-300" : ""}`}>{change ? signed(change) : "same"}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {typed && !options.length && list !== "loading" && <p className="px-2 py-4 text-sm text-muted">Nothing found. Try another spelling.</p>}
      {typed && list !== "ready" && (
        <p role="status" className="px-2 py-3 text-xs text-muted">
          {list === "loading" ? "Loading more foods..." : "Showing Bangladeshi foods only. Check your connection for the full list."}
        </p>
      )}
    </Sheet>
  );
}
