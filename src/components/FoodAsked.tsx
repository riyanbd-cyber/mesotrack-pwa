"use client";

import { useState } from "react";
import AlertsSwitch from "@/components/AlertsSwitch";
import { howMuch } from "@/components/FoodLog";
import { addUp } from "@/lib/dietPlanEngine";
import type { DietDay } from "@/lib/dietStore";
import { EXTRA, ateFoodRequest, cancelFoodRequest, withoutRequest, type FoodRequest } from "@/lib/foodRequests";

const LINK = "min-h-11 cursor-pointer text-sm font-medium disabled:opacity-40";

/** One thing the client asked their coach, and where it stands. */
export default function FoodAsked({ request: r, coach, day, onDay, onChanged }: {
  request: FoodRequest;
  coach: string;
  day: DietDay;
  onDay: (day: DietDay) => void;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [gone, setGone] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setProblem("");
    try {
      await work();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
    await onChanged();
    setBusy(false);
  }
  const notEaten = (
    <button
      type="button" disabled={busy} className={`${LINK} text-muted hover:text-fg`}
      onClick={() => void run(async () => {
        if (r.status === "waiting") await cancelFoodRequest(r);
        onDay(withoutRequest(day, r));
        setGone(true);
      })}
    >
      I didn&apos;t eat it
    </button>
  );
  if (gone) return null;

  const meal = r.meal === EXTRA ? "extra food" : r.meal_title.toLowerCase();
  const inDay = Boolean(r.meal === EXTRA ? day.extra?.some((f) => r.foods.some((x) => x.name === f.name)) : day.plates?.[r.meal]);
  const title =
    r.status === "no" ? `${coach} said no`
    : r.status === "yes" ? (r.ate ? `${coach} has seen what you ate` : `${coach} said yes`)
    : r.ate ? `We told ${coach} you ate this` : `Waiting for ${coach}`;
  const next =
    r.status === "no" ? "Please stay with your plan."
    : r.status === "yes" ? (Object.values(r.fit).some((f) => f.from !== f.to) ? "" : "Your other meals stay the same.")
    : r.ate ? `Keep to your plan for now. The rest of today changes when ${coach} answers.` : "Can't wait? Eat it, then tap the button below.";
  return (
    <section aria-label={`Your ${meal}: ${title}`} role="status" className="rounded-2xl bg-panel p-5 text-sm">
      <p className={`font-semibold ${r.status === "yes" ? "text-accent" : r.status === "no" ? "text-amber-300" : ""}`}>{title}</p>
      <p className="mt-1 text-muted">
        {r.meal_title}: {r.foods.map((f) => `${f.name}${howMuch(f) && ` ${howMuch(f)}`}`).join(", ")} · <span className="tabular-nums-ui">{Math.round(addUp(r.foods).kcal).toLocaleString()} kcal</span>
      </p>
      {r.reply && <p className="mt-3 whitespace-pre-wrap break-words">“{r.reply}”</p>}
      {next && <p className="mt-3">{next}</p>}
      <div className="mt-1 flex flex-wrap gap-x-5 empty:hidden">
        {r.status === "waiting" && !r.ate && (
          <>
            <button type="button" disabled={busy} onClick={() => void run(() => ateFoodRequest(r.id))} className={`${LINK} text-accent`}>I already ate it</button>
            <button type="button" disabled={busy} onClick={() => void run(() => cancelFoodRequest(r))} className={`${LINK} text-muted hover:text-fg`}>Cancel</button>
          </>
        )}
        {inDay && ((r.status === "waiting" && r.ate) || (r.status === "yes" && !r.ate)) && notEaten}
      </div>
      {r.status === "waiting" && <AlertsSwitch text={`Get an alert when ${coach} answers`} />}
      {problem && <p role="alert" className="mt-2 text-rose-300">{problem}</p>}
    </section>
  );
}
