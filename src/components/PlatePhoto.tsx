"use client";

import { useState } from "react";
import Link from "next/link";
import { INPUT, PRIMARY, Pills } from "@/components/ui";
import type { ExtraFood } from "@/lib/dietStore";
import { searchFoods, type Food } from "@/lib/foods";
import type { PlateFood } from "@/lib/plate";

export type PhotoAccess = { on: boolean; plan?: "guest" | "free" | "paid" | "owner"; left?: number; paused?: boolean };

const LONGEST_SIDE = 1024;
const OIL = [{ id: "less", label: "Less" }, { id: "normal", label: "Normal" }, { id: "more", label: "More" }] as const;
type Oil = (typeof OIL)[number]["id"];
const OIL_FAT: Record<Oil, number> = { less: 0.6, normal: 1, more: 1.4 };

const PROBLEMS: Record<string, string> = {
  no_food: "We couldn't see any food in that photo. Try again from above, with good light. It didn't use up a photo.",
  none_left: "You've used all your photos for now.",
  paused: "Photos are paused for the rest of this month. You can still search for your food.",
  signin: "Please sign in again to use photos.",
  format: "We couldn't open that picture. Try another one.",
  failed: "We couldn't read that photo. Please try again. If it keeps happening, search for your food instead.",
};

/** Makes the photo small, and drops hidden details such as where it was taken. */
async function shrink(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const paint = canvas.getContext("2d");
  if (!paint) throw new Error("No canvas");
  paint.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
}

/** Oil only changes cooked food: plain rice or fruit stays the same. */
function withOil(food: PlateFood, oil: Oil): PlateFood {
  const fat = food.f >= 3 ? food.f * OIL_FAT[oil] : food.f;
  return { ...food, f: fat, kcal: food.kcal + (fat - food.f) * 9 };
}

function toLog(food: PlateFood, grams: number, oil: Oil): ExtraFood {
  const x = grams / 100;
  const { kcal, p, c, f } = withOil(food, oil);
  const round = (n: number) => Math.round(n * x * 10) / 10;
  return { name: food.name, grams, kcal: Math.round(kcal * x), p: round(p), c: round(c), f: round(f) };
}

type Line = { food: PlateFood; grams: string };

/** "Photo of your plate": take a picture, check what was found, add it all at once. */
export default function PlatePhoto({
  access,
  foods,
  onAdd,
  onOpen,
  onLeft,
}: {
  access: PhotoAccess;
  foods: Food[];
  onAdd: (foods: ExtraFood[]) => void;
  /** Called with true while the photo or its results should have the whole box. */
  onOpen: (open: boolean) => void;
  onLeft: (left: number) => void;
}) {
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");
  const [lines, setLines] = useState<Line[] | null>(null);
  const [oil, setOil] = useState<Oil>("normal");
  const [changing, setChanging] = useState<number | null>(null);

  function close() {
    setLines(null);
    onOpen(false);
  }

  async function send(file: File) {
    setProblem("");
    setReading(true);
    let issue = "failed";
    try {
      const photo = await shrink(file).catch(() => "");
      if (!photo) {
        issue = "format";
        return;
      }
      const res = await fetch("/api/plate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photo }),
      });
      const body = await res.json();
      if (!res.ok) {
        issue = body.error in PROBLEMS ? body.error : "failed";
        if (issue === "none_left") onLeft(0);
        return;
      }
      issue = "";
      onLeft(body.left);
      setOil("normal");
      setLines(body.foods.map((food: PlateFood) => ({ food, grams: String(food.grams) })));
      onOpen(true);
    } catch {
      // Lost connection: "failed" is already the message.
    } finally {
      setProblem(issue && PROBLEMS[issue]);
      setReading(false);
    }
  }

  if (lines) {
    const ready = lines.map((line) => toLog(line.food, Math.min(5000, Math.max(0, Number(line.grams) || 0)), oil));
    const total = ready.reduce((sum, f) => sum + f.kcal, 0);
    const update = (i: number, next: Partial<Line>) => setLines(lines.map((line, j) => (j === i ? { ...line, ...next } : line)));

    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onAdd(ready);
        }}
        className="flex flex-col gap-4 p-4"
      >
        <div>
          <p className="font-medium">Is this right?</p>
          <p className="mt-1 text-xs text-muted">This is an estimate from your photo. Change anything that looks wrong.</p>
        </div>
        <ul className="divide-y divide-line">
          {lines.map((line, i) => (
            <li key={i} className="py-3">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{line.food.name}</p>
                  <p className="mt-0.5 text-xs text-muted tabular-nums-ui">
                    {ready[i].kcal} kcal · {Math.round(ready[i].p)}P · {Math.round(ready[i].c)}C · {Math.round(ready[i].f)}F
                  </p>
                </div>
                <input
                  type="number" inputMode="numeric" min={1} max={5000} step="any" required aria-label={`Grams of ${line.food.name}`}
                  value={line.grams} onChange={(e) => update(i, { grams: e.target.value })} onFocus={(e) => e.target.select()}
                  className={`${INPUT} !w-20 text-right`}
                />
                <span className="text-xs text-muted">g</span>
                <button
                  type="button" aria-label={`Remove ${line.food.name}`}
                  onClick={() => {
                    setChanging(null);
                    if (lines.length === 1) close();
                    else setLines(lines.filter((_, j) => j !== i));
                  }}
                  className="h-10 w-8 cursor-pointer text-lg text-muted hover:text-rose-300"
                >
                  ×
                </button>
              </div>
              {changing === i ? (
                <Swap
                  foods={foods}
                  onPick={(food) => {
                    update(i, { food: { name: food.name, grams: line.food.grams, kcal: food.kcal, p: food.p, c: food.c, f: food.f, known: true } });
                    setChanging(null);
                  }}
                  onClose={() => setChanging(null)}
                />
              ) : (
                <button type="button" onClick={() => setChanging(i)} className="cursor-pointer py-1.5 text-xs font-medium text-accent">
                  Wrong food?
                </button>
              )}
            </li>
          ))}
        </ul>
        {lines.some((line) => line.food.f >= 3) && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted">Oil used</p>
            <Pills label="Oil used" options={[...OIL]} value={oil} onChange={setOil} />
          </div>
        )}
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={close} className="cursor-pointer px-4 text-sm font-medium text-muted hover:text-fg">Cancel</button>
          <button type="submit" className={PRIMARY}>Add {total} kcal</button>
        </div>
      </form>
    );
  }

  const { plan, left = 0, paused } = access;
  const box = "mb-3 block w-full rounded-xl border border-dashed border-line px-4 py-3.5 text-center text-sm";
  const note = (text: string) => <span className="mt-0.5 block text-xs font-normal text-muted">{text}</span>;

  if (plan === "guest") {
    return (
      <Link href="/auth" className={`${box} font-medium text-accent`}>
        Take a photo of your plate
        {note("Sign in to try it free")}
      </Link>
    );
  }
  if (paused || (left <= 0 && !reading)) {
    return (
      <p className={`${box} text-muted`}>
        {paused ? PROBLEMS.paused : plan === "free" ? "You've used your free photos. Subscriptions are coming soon." : "You've used today's photos. You get more tomorrow."}
      </p>
    );
  }
  return (
    <>
      <label className={`${box} font-medium text-accent focus-within:border-accent ${reading ? "" : "cursor-pointer hover:bg-field"}`}>
        {reading ? "Looking at your plate..." : "Take a photo of your plate"}
        {note(reading ? "This takes a few seconds" : plan === "free" ? `${left} free ${left === 1 ? "photo" : "photos"} left` : `${left} left today`)}
        <input
          type="file" accept="image/*" disabled={reading} className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) send(file);
          }}
        />
      </label>
      <p role="status" className={problem ? "mb-3 px-2 text-sm text-rose-300" : "sr-only"}>{problem}</p>
    </>
  );
}

function Swap({ foods, onPick, onClose }: { foods: Food[]; onPick: (food: Food) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  return (
    <div className="mt-2">
      <input
        type="search" aria-label="Search for the right food" placeholder="What is it?" autoFocus
        value={query} onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        className={INPUT}
      />
      {searchFoods(foods, query, 6).map((food) => (
        <button
          key={food.name} type="button" onClick={() => onPick(food)}
          className="block w-full cursor-pointer rounded-lg px-2 py-2.5 text-left text-sm hover:bg-field"
        >
          {food.name}
        </button>
      ))}
      <button type="button" onClick={onClose} className="cursor-pointer py-2 text-xs font-medium text-muted hover:text-fg">Keep it as it is</button>
    </div>
  );
}
