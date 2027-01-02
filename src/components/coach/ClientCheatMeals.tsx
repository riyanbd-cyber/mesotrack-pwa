"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useCoach } from "@/components/coach/CoachArea";
import FoodEditor from "@/components/coach/FoodEditor";
import PlanCheatMeal from "@/components/coach/PlanCheatMeal";
import Portions, { portionFit } from "@/components/coach/Portions";
import { CARD, INPUT, LoadError, PRIMARY, SECONDARY } from "@/components/ui";
import { addDays, cancelCheatMeal, checkCheatMeal, cheatTitle, dayWords, listCheatMeals, todayHere, type CheatMeal } from "@/lib/cheatMeals";
import type { CoachLink } from "@/lib/coach";
import { dayOf, dayView, dietPlan } from "@/lib/dietDay";
import { addUp, type DietPlanSnapshot } from "@/lib/dietPlanEngine";
import { getDietValue, type DietDay, type Swaps } from "@/lib/dietStore";
import { fitRest, restStarts } from "@/lib/fitDay";
import { EXTRA, clientNow, foodPhotoLink, listFoodRequests, mealWords, wholeDay, withRequest, type FoodRequest } from "@/lib/foodRequests";
import { useLoad } from "@/lib/useLoad";
import { useLookAgain } from "@/lib/useFoodRequests";

const CLOSE = 100;
const LINK = "min-h-11 cursor-pointer text-sm font-medium disabled:opacity-40";
const message = (e: unknown) => (e instanceof Error ? e.message : "That didn't work. Try again.");

/** A client's cheat meals: giving one, and checking the numbers of what they sent. */
export default function ClientCheatMeals({ client, data, onFresh }: {
  client: CoachLink;
  data: Record<string, unknown>;
  /** Loads the client's diet again. */
  onFresh: () => Promise<void>;
}) {
  const { reload: reloadHome } = useCoach();
  const load = useCallback(async () => {
    const [requests, cheats] = await Promise.all([listFoodRequests(client.id), listCheatMeals(client.id)]);
    return { requests: requests ?? [], cheats };
  }, [client.id]);
  const { data: found, error, reload } = useLoad(load);
  useLookAgain(useCallback(() => void Promise.all([reload(), onFresh()]), [reload, onFresh]), true);
  /** Giving a new one, or changing this one. */
  const [planning, setPlanning] = useState<CheatMeal | "new" | null>(null);
  const [problem, setProblem] = useState("");

  const diet = dietPlan(data);
  const first = client.client_name.trim().split(/\s+/)[0];
  if (error && !found) return <LoadError message={error} onRetry={() => void reload()} />;
  if (!found || !diet) return null;

  const waiting = found.requests.filter((r) => r.status === "waiting").reverse();
  const checked = found.requests.filter((r) => r.status === "yes");
  const planned = found.cheats.filter((m) => !m.cancelled_at && m.on_date >= addDays(todayHere(), -1));
  const open = planned.filter((m) => !m.sent_at).reverse();
  const weeks = getDietValue(data, "weeks") ?? [1];

  return (
    <section aria-label="Cheat meals" className="flex flex-col gap-4">
      {waiting.map((r) => (
        <Check
          key={r.id} request={r} first={first} plan={diet.plan} locked={diet.locked}
          day={dayOf(data, r.week, r.day)} weekSwaps={getDietValue(data, `swaps:${r.week}`) ?? {}}
          onDone={async () => {
            await Promise.all([reload(), onFresh(), reloadHome()]);
          }}
        />
      ))}

      <div className={CARD}>
        <h2 className="text-base font-semibold">Cheat meals</h2>
        {!diet.coach || diet.coach.ended ? (
          <p className="mt-1 text-sm text-muted">Send {first} a diet plan below first. Then you can give cheat meals.</p>
        ) : (
          <>
            {open.length === 0 && <p className="mt-1 text-sm text-muted">{first} can only send food outside the plan on a day you choose.</p>}
            <ul className="divide-y divide-line">
              {open.map((m) => (
                <li key={m.id} className="py-3 text-sm">
                  <p className="font-medium">{cheatTitle(m)}, {dayWords(m.on_date)}</p>
                  <p className="mt-0.5 text-xs text-muted">{m.on_date > todayHere() ? "Given" : "Waiting for the picture"}{Object.keys(m.fit).length > 0 && ". You changed other meals that day"}{m.note && ` · “${m.note}”`}</p>
                  <div className="-mb-2 flex gap-5">
                    <button type="button" aria-label={`Change the cheat meal ${dayWords(m.on_date)}`} onClick={() => setPlanning(m)} className={`${LINK} text-accent`}>Change</button>
                    <button
                      type="button" aria-label={`Remove the cheat meal ${dayWords(m.on_date)}`} className={`${LINK} text-muted hover:text-fg`}
                      onClick={() => {
                        setProblem("");
                        void cancelCheatMeal(m.id).catch((e) => setProblem(message(e))).then(reload);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {problem && <p role="alert" className="mt-2 text-sm text-rose-300">{problem}</p>}
            <button type="button" onClick={() => setPlanning("new")} className={`${SECONDARY} mt-3 w-full`}>Give a cheat meal</button>
          </>
        )}
        {checked.length > 0 && (
          <details className="mt-3 border-t border-line pt-1">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Checked this week</summary>
            <ul className="divide-y divide-line">
              {checked.map((r) => (
                <li key={r.id} className="py-3 text-sm">
                  {r.foods.map((f) => f.name).join(", ")}
                  <span className="mt-0.5 block text-xs text-muted tabular-nums-ui">
                    {cheatTitle(r)}, {dayWords(r.on_date)} · {Math.round(addUp(r.foods).kcal).toLocaleString()} kcal{r.reply && ` · “${r.reply}”`}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {planning && (
        <PlanCheatMeal
          linkId={client.id} first={first} plan={diet.plan} locked={diet.locked} swaps={getDietValue(data, `swaps:${weeks[weeks.length - 1]}`) ?? {}}
          planned={planned} now={planning === "new" ? undefined : planning} onDone={reload} onClose={() => setPlanning(null)}
        />
      )}
    </section>
  );
}

/** One cheat meal a client sent: the picture, the numbers to check, and the rest of that day. */
function Check({ request: r, first, plan, locked, day, weekSwaps, onDone }: {
  request: FoodRequest; first: string; plan: DietPlanSnapshot; locked: boolean; day: DietDay; weekSwaps: Swaps; onDone: () => Promise<void>;
}) {
  const [foods, setFoods] = useState(r.foods);
  /** Portions the coach set here, by planned item. The others stay as they are. */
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
    // A dinner sent early leaves the meals before it open.
    const from = over ? plan.meals.length : restStarts(plan, withFood, weekSwaps, hour, locked, [r.meal]);
    const normal = dayView(plan, { ...withFood, fit: undefined }, weekSwaps, locked).meals.slice(from);
    const now = new Map(dayView(plan, withFood, weekSwaps, locked).meals.flatMap((m) => m.items.map((it) => [it.id, it.food.grams])));
    const rest = normal.flatMap((m) => m.items.map((it) => ({ id: it.id, meal: m.title.split(" / ")[0], name: it.food.name, from: it.food.grams, to: now.get(it.id) ?? it.food.grams })));
    // What we'd do to stay near the target.
    const suggested = over ? {} : fitRest(plan, withFood, weekSwaps, hour, locked, [r.meal]);
    return { withFood, rest, suggested };
  }, [plan, day, r, foods, over, weekSwaps, hour, locked]);

  const rest = work.rest.map((it) => ({ ...it, to: mine[it.id] ?? it.to }));
  // Also those set back to the plan, when they were changed before.
  const fit = portionFit(rest.filter((it) => it.to !== it.from || day.fit?.[it.id]));
  const after = wholeDay(dayView(plan, { ...work.withFood, fit: { ...work.withFood.fit, ...fit } }, weekSwaps, locked), work.withFood.extra);
  const goal = plan.targets;
  const off = Math.round(after.kcal - goal.kcal);
  const isSuggested = rest.every((it) => it.to === (work.suggested[it.id]?.to ?? it.from));
  const ready = foods.length > 0 && foods.every((f) => f.name.trim());

  async function send() {
    setBusy(true);
    setProblem("");
    try {
      await checkCheatMeal(r, foods.map((f) => ({ ...f, name: f.name.trim() })), fit, reply.trim());
    } catch (e) {
      setProblem(message(e));
      setBusy(false);
    }
    await onDone();
  }

  return (
    <article className={CARD}>
      <h2 className="text-base font-semibold">{first}&apos;s cheat meal {r.meal === EXTRA ? "on top of the plan" : mealWords(r)}</h2>
      <p className="mt-0.5 text-xs text-muted">{new Date(r.created_at).toLocaleString("en-GB", { weekday: "short", hour: "numeric", minute: "2-digit", hour12: true })}</p>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- a private address that stops working after an hour
        <img src={photo} alt={`Picture of ${first}'s food`} className="mt-4 max-h-80 w-full rounded-xl object-cover" />
      )}
      {r.note && <p className="mt-3 whitespace-pre-wrap break-words text-sm">“{r.note}”</p>}

      <h3 className="mt-5 text-sm font-semibold">What&apos;s in it</h3>
      <p className="mt-0.5 text-xs text-muted">{r.foods.length ? "Our guess from the picture. Change anything that's off." : "We couldn't read this picture. Add what you see."}</p>
      <FoodEditor foods={foods} onChange={setFoods} />

      <h3 className="mt-6 text-sm font-semibold">The rest of {over ? "that day" : "today"}</h3>
      {rest.length > 0 ? (
        <>
          <p className="mt-0.5 text-xs text-muted">Stays as it is, unless you change it here.</p>
          {!isSuggested && Object.keys(work.suggested).length > 0 && (
            <button type="button" onClick={() => setMine(Object.fromEntries(rest.map((it) => [it.id, work.suggested[it.id]?.to ?? it.from])))} className={`${LINK} text-accent`}>
              Fit it to the cheat meal
            </button>
          )}
          <Portions items={rest} onSet={(id, grams) => setMine({ ...mine, [id]: grams })} />
          {rest.some((it) => it.to !== it.from) && (
            <button type="button" onClick={() => setMine(Object.fromEntries(rest.map((it) => [it.id, it.from])))} className={`${LINK} text-muted hover:text-fg`}>Keep the normal plan</button>
          )}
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
      {!ready && <p className="mt-3 text-sm text-muted">{foods.length ? "Give every food a name first." : "Add at least one food first."}</p>}
      <button type="button" disabled={busy || !ready} onClick={() => void send()} className={`${PRIMARY} mt-3 w-full`}>{busy ? "Sending..." : `Add it to ${first}'s day`}</button>
    </article>
  );
}
