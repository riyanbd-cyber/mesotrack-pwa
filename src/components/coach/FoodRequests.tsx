"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Counter from "@/components/Counter";
import { howMuch } from "@/components/FoodLog";
import PlateSheet from "@/components/PlateSheet";
import { useCoach } from "@/components/coach/CoachArea";
import { CARD, INPUT, LoadError, PRIMARY, SECONDARY } from "@/components/ui";
import type { CoachLink } from "@/lib/coach";
import { dayOf, dayView, dietPlan } from "@/lib/dietDay";
import { addUp, isEgg, type DietPlanSnapshot } from "@/lib/dietPlanEngine";
import { getDietValue, type DietDay, type Swaps } from "@/lib/dietStore";
import { fitRest, restStarts } from "@/lib/fitDay";
import { EXTRA, answerFoodRequest, mealWords, clientNow, foodPhotoLink, listFoodRequests, wholeDay, withRequest, type FoodRequest } from "@/lib/foodRequests";
import { useLoad } from "@/lib/useLoad";
import { useLookAgain } from "@/lib/useFoodRequests";

const CLOSE = 100;

/** Food a client asks about or already ate, for the coach to decide. */
export default function FoodRequests({ client, data, onFresh }: {
  client: CoachLink;
  data: Record<string, unknown>;
  /** Loads the client's diet again. */
  onFresh: () => Promise<void>;
}) {
  const { reload: reloadHome } = useCoach();
  const load = useCallback(() => listFoodRequests(client.id), [client.id]);
  const { data: requests, error, reload } = useLoad(load);
  const look = useCallback(() => void Promise.all([reload(), onFresh()]), [reload, onFresh]);
  useLookAgain(look, true);

  const diet = dietPlan(data);
  if (error && !requests) return <LoadError message={error} onRetry={() => void reload()} />;
  if (!requests?.length || !diet) return null;
  const waiting = requests.filter((r) => r.status === "waiting").reverse();
  const answered = requests.filter((r) => r.status !== "waiting");
  return (
    <section aria-label="Food to decide" className="flex flex-col gap-4">
      {waiting.map((r) => (
        <Decide
          // What they see must start again when it changes from a question to eaten.
          key={`${r.id}:${r.ate}`} request={r} name={client.client_name} plan={diet.plan} locked={diet.locked}
          ahead={requests.filter((q) => q.week === r.week && q.day === r.day && !q.ate && (q.status === "yes" || q.id === r.id)).map((q) => q.meal)}
          day={dayOf(data, r.week, r.day)} weekSwaps={getDietValue(data, `swaps:${r.week}`) ?? {}}
          onDone={async () => {
            await Promise.all([reload(), onFresh(), reloadHome()]);
          }}
        />
      ))}
      {answered.length > 0 && (
        <details className="rounded-2xl bg-panel px-5 py-4">
          <summary className="cursor-pointer text-sm font-medium">Food you decided on this week</summary>
          <ul className="mt-2 divide-y divide-line">
            {answered.map((r) => (
              <li key={r.id} className="py-3 text-sm">
                <span className={r.status === "yes" ? "text-accent" : "text-amber-300"}>{r.ate ? "Already eaten" : r.status === "yes" ? "Yes" : "No"}</span>: {r.foods.map((f) => f.name).join(", ")}
                <span className="block text-xs text-muted">{r.meal_title}, {shortDate(r.on_date)}{r.reply && ` · “${r.reply}”`}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

function Decide({ request: r, name, plan, locked, ahead, day, weekSwaps, onDone }: {
  request: FoodRequest; name: string; plan: DietPlanSnapshot; locked: boolean;
  /** Meals with food that's allowed but not eaten yet. */
  ahead: string[];
  day: DietDay; weekSwaps: Swaps; onDone: () => Promise<void>;
}) {
  const first = name.trim().split(/\s+/)[0];
  const [foods, setFoods] = useState(r.foods);
  const [editing, setEditing] = useState(false);
  /** Portions the coach set by hand, by planned item. The others follow our suggestion. */
  const [mine, setMine] = useState<Record<string, number>>({});
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => {
    let gone = false;
    if (r.photo) foodPhotoLink(r.photo).then((url) => !gone && setPhoto(url), () => {});
    return () => {
      gone = true;
    };
  }, [r.photo]);

  const { date, hour: exactly } = clientNow(r);
  // To the half hour, so the list stays still while the coach is looking.
  const hour = Math.floor(exactly * 2) / 2;
  const over = date > r.on_date;
  const work = useMemo(() => {
    const withFood = withRequest(plan, day, { ...r, foods, status: "yes", fit: {} });
    const suggested = over ? {} : fitRest(plan, withFood, weekSwaps, hour, locked, ahead);
    const from = over ? plan.meals.length : restStarts(plan, withFood, weekSwaps, hour, locked, ahead);
    const rest = dayView(plan, { ...withFood, fit: undefined }, weekSwaps, locked).meals.slice(from).flatMap((m) =>
      m.items.map((it) => ({ id: it.id, meal: m.title.split(" / ")[0], name: it.food.name, per: it.food.per, from: it.food.grams, to: suggested[it.id]?.to ?? it.food.grams })));
    return { withFood, rest };
  }, [plan, day, r, foods, over, weekSwaps, hour, locked, ahead]);

  const rest = work.rest.map((it) => ({ ...it, to: mine[it.id] ?? it.to }));
  // Also those set back to the plan, when an earlier answer today had changed them.
  const fit: FoodRequest["fit"] = Object.fromEntries(
    rest.filter((it) => it.to !== it.from || day.fit?.[it.id]).map((it) => [it.id, { name: it.name, from: it.from, to: it.to, coach: true as const }])
  );
  const after = wholeDay(dayView(plan, { ...work.withFood, fit: { ...work.withFood.fit, ...fit } }, weekSwaps, locked), work.withFood.extra);
  const goal = plan.targets;
  const off = Math.round(after.kcal - goal.kcal);
  const total = addUp(foods);
  const oil = foods.reduce((n, f) => n + (f.oil ?? 0), 0);

  async function answer(yes: boolean) {
    setBusy(true);
    setProblem("");
    try {
      await answerFoodRequest(r, yes, foods, yes ? fit : {}, reply.trim());
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That didn't work. Try again.");
      setBusy(false);
    }
    await onDone();
  }

  const meal = r.meal === EXTRA ? "on top of the plan" : mealWords(r);
  return (
    <article className={CARD}>
      <p className={`text-base font-semibold ${r.ate ? "text-amber-300" : ""}`}>{r.ate ? `${first} already ate this ${meal}` : `${first} wants to eat this ${meal}`}</p>
      <p className="mt-0.5 text-xs text-muted">{new Date(r.created_at).toLocaleString("en-GB", { weekday: "short", hour: "numeric", minute: "2-digit", hour12: true })}</p>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- a private address that stops working after an hour
        <img src={photo} alt={`Picture of ${first}'s food`} className="mt-4 max-h-80 w-full rounded-xl object-cover" />
      )}
      {r.note && <p className="mt-3 whitespace-pre-wrap break-words text-sm">“{r.note}”</p>}

      <ul className="mt-4 flex flex-col gap-2 text-sm">
        {foods.map((f, i) => (
          <li key={i} className="flex justify-between gap-4">
            <span className="min-w-0">{f.name}<span className="block text-xs text-muted">{[howMuch(f), f.oil ? `${f.oil} ml oil` : ""].filter(Boolean).join(" · ")}</span></span>
            <span className="shrink-0 text-muted tabular-nums-ui">{f.kcal} kcal</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t border-line pt-3 text-sm font-semibold tabular-nums-ui">
        {Math.round(total.kcal).toLocaleString()} kcal
        <span className="font-normal text-muted"> · {Math.round(total.p)}P · {Math.round(total.c)}C · {Math.round(total.f)}F{oil > 0 && ` · ${oil} ml oil`}</span>
      </p>
      {!r.ate && <button type="button" onClick={() => setEditing(true)} className="min-h-11 cursor-pointer text-sm font-medium text-accent">Change the food or pieces</button>}

      <h3 className="mt-4 text-sm font-semibold">{first}&apos;s other meals today</h3>
      {rest.length > 0 ? (
        <>
          <p className="mt-0.5 text-xs text-muted">Our suggestion, in grams. Change anything you like.</p>
          <ul className="mt-2 divide-y divide-line">
            {rest.map((it) => {
              const size = isEgg(it.name) ? 50 : it.from < 30 ? 5 : 10;
              const set = (to: number) => setMine({ ...mine, [it.id]: Math.min(2000, Math.max(0, Math.round(to))) });
              return (
                <li key={it.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    {it.name}
                    <span className="block text-xs text-muted">{it.meal}{it.to !== it.from && <span className="text-accent"> · was {it.from}g</span>}</span>
                  </span>
                  <Counter label={`${it.name} for ${it.meal}, in grams`} value={it.to} onLess={() => set(it.to - size)} onMore={() => set(it.to + size)} onType={set} />
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap gap-x-5 text-sm font-medium">
            {Object.keys(mine).length > 0 && <button type="button" onClick={() => setMine({})} className="min-h-11 cursor-pointer text-accent">Use the suggestion</button>}
            {rest.some((it) => it.to !== it.from) && (
              <button type="button" onClick={() => setMine(Object.fromEntries(rest.map((it) => [it.id, it.from])))} className="min-h-11 cursor-pointer text-muted hover:text-fg">Keep the normal plan</button>
            )}
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted">{over ? "That day is over, so there's nothing left to change." : "There are no meals left today to change."}</p>
      )}

      <div role="status" className="mt-3 rounded-xl bg-field px-4 py-3 text-sm tabular-nums-ui">
        <p>
          The whole day: <span className="font-semibold">{Math.round(after.kcal).toLocaleString()}</span> of {goal.kcal.toLocaleString()} kcal
          <span className={Math.abs(off) <= CLOSE ? "text-accent" : "text-amber-300"}> ({Math.abs(off) <= CLOSE ? "on target" : `${Math.abs(off).toLocaleString()} ${off > 0 ? "over" : "under"}`})</span>
        </p>
        <p className="mt-1 text-xs text-muted">Protein {Math.round(after.p)}/{goal.p}g · Carbs {Math.round(after.c)}/{goal.c}g · Fat {Math.round(after.f)}/{goal.f}g</p>
      </div>

      <label className="mt-4 block">
        <span className="sr-only">A note for {first}</span>
        <input maxLength={500} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={`A note for ${first}, if you like`} className={INPUT} />
      </label>
      {problem && <p role="alert" className="mt-3 text-sm text-rose-300">{problem}</p>}
      {r.ate ? (
        <button type="button" disabled={busy} onClick={() => void answer(true)} className={`${PRIMARY} mt-3 w-full`}>{busy ? "Sending..." : `Send to ${first}`}</button>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => void answer(false)} className={SECONDARY}>No</button>
          <button type="button" disabled={busy} onClick={() => void answer(true)} className={PRIMARY}>{busy ? "Sending..." : "Yes, send"}</button>
        </div>
      )}
      {editing && (
        <PlateSheet
          meals={[]} startAt={r.meal} saved={foods} usual={[]} heading={`What ${first} can eat`}
          onSave={(_, next) => {
            if (!next.length) return "Keep at least one food, or say no.";
            setFoods(next);
            setMine({});
            setEditing(false);
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </article>
  );
}
