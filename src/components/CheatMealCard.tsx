"use client";

import { useEffect, useState } from "react";
import AlertsSwitch from "@/components/AlertsSwitch";
import { howMuch } from "@/components/FoodLog";
import Sheet from "@/components/Sheet";
import { INPUT, PRIMARY, SECONDARY } from "@/components/ui";
import { cheatTitle, dayWords, sendCheatMeal, todayHere, type CheatMeal } from "@/lib/cheatMeals";
import { addUp } from "@/lib/dietPlanEngine";
import type { ExtraFood } from "@/lib/dietStore";
import { EXTRA, cancelFoodRequest, type FoodRequest } from "@/lib/foodRequests";
import type { PlateFood } from "@/lib/plate";
import { lineSeen, toFood } from "@/lib/plateLines";
import { shrinkPhoto } from "@/lib/shrinkPhoto";

const LONGEST_SIDE = 1024;
const message = (e: unknown) => (e instanceof Error ? e.message : "That didn't work. Try again.");
const inWords = (m: CheatMeal) => (m.meal === EXTRA ? "on top of your planned meals" : `instead of your planned ${m.meal_title.toLowerCase()}`);

/** A cheat meal the coach gave that hasn't been sent yet. The picture can be taken from the day itself. */
export function CheatMealCard({ cheat, coach, week, onSent }: {
  cheat: CheatMeal;
  coach: string;
  /** The diet week of its day. */
  week: number;
  onSent: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const day = dayWords(cheat.on_date);
  const now = cheat.on_date <= todayHere();
  const changed = Object.values(cheat.fit).some((f) => f.from !== f.to);
  return (
    <section aria-label={`Cheat meal ${day}`} className={`rounded-2xl p-5 text-sm ${now ? "border border-accent bg-accent/10" : "bg-panel"}`}>
      <p className={`font-semibold ${now ? "text-base" : ""}`}>Cheat meal {day}</p>
      <p className="mt-1 text-muted">
        {cheatTitle(cheat)}, {inWords(cheat)}.{changed && ` ${coach} changed your other meals ${now ? "to fit" : "that day"}.`}
      </p>
      {cheat.note && <p className="mt-2 whitespace-pre-wrap break-words">“{cheat.note}”</p>}
      {now && (
        <>
          <button type="button" onClick={() => setOpen(true)} className={`${PRIMARY} mt-4 w-full`}>Send a picture of it</button>
          {day === "today" && <p className="mt-2 text-center text-xs text-muted">Take it before you start eating.</p>}
        </>
      )}
      {open && <CheatMealSheet cheat={cheat} coach={coach} week={week} onSent={onSent} onClose={() => setOpen(false)} />}
    </section>
  );
}

type Reading = "no" | "busy" | "done" | "failed" | "no_food";

/** The picture, what we see in it, and a note. The numbers are for the coach to change. */
function CheatMealSheet({ cheat, coach, week, onSent, onClose }: { cheat: CheatMeal; coach: string; week: number; onSent: () => Promise<void>; onClose: () => void }) {
  const [canRead, setCanRead] = useState<boolean | null>(null);
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null>(null);
  const [reading, setReading] = useState<Reading>("no");
  const [foods, setFoods] = useState<ExtraFood[]>([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let gone = false;
    fetch("/api/plate").then((res) => (res.ok ? res.json() : null)).catch(() => null).then((access) => !gone && setCanRead(Boolean(access?.on)));
    return () => {
      gone = true;
    };
  }, []);

  async function take(file: File) {
    setProblem("");
    let photo: string;
    try {
      photo = await shrinkPhoto(file, LONGEST_SIDE);
    } catch {
      setProblem("We couldn't open that picture. Try another one.");
      return;
    }
    const bytes = Uint8Array.from(atob(photo), (c) => c.charCodeAt(0));
    setPicture({ blob: new Blob([bytes], { type: "image/jpeg" }), url: `data:image/jpeg;base64,${photo}` });
    setFoods([]);
    if (!canRead) return setReading("failed");
    setReading("busy");
    try {
      const res = await fetch("/api/plate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photo, cheat: cheat.id, offset: -new Date().getTimezoneOffset() }),
      });
      const body = await res.json();
      if (res.ok) setFoods((body.foods as PlateFood[]).map((food) => toFood(lineSeen(food), "normal")));
      setReading(res.ok ? "done" : body.error === "no_food" ? "no_food" : "failed");
    } catch {
      setReading("failed");
    }
  }

  async function send() {
    if (!picture) return;
    setSending(true);
    setProblem("");
    try {
      await sendCheatMeal(cheat, week, foods, picture.blob, note.trim());
      onClose();
      await onSent();
    } catch (e) {
      setProblem(message(e));
      setSending(false);
    }
  }

  const total = addUp(foods);
  const busy = reading === "busy" || sending;
  const pick = (text: string, look: string) => (
    <label className={`${look} block text-center focus-within:border-accent ${busy || canRead === null ? "opacity-40" : "cursor-pointer"}`}>
      {text}
      <input
        type="file" accept="image/*" disabled={busy || canRead === null} className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void take(file);
        }}
      />
    </label>
  );

  return (
    <Sheet
      title="Your cheat meal" onClose={onClose}
      bottom={picture && (
        <>
          {problem && <p role="alert" className="mb-3 text-sm text-rose-300">{problem}</p>}
          <button type="button" disabled={busy} onClick={() => void send()} className={`${PRIMARY} w-full`}>{sending ? "Sending..." : `Send to ${coach}`}</button>
        </>
      )}
    >
      <div className="flex flex-col gap-5 pb-2">
        {!picture ? (
          <>
            <p className="text-sm text-muted">Show everything you&apos;ll eat and drink, from above, with good light. Keep people&apos;s faces out of it.</p>
            {pick("Take a picture", `${PRIMARY} w-full`)}
            {problem && <p role="alert" className="text-sm text-rose-300">{problem}</p>}
          </>
        ) : (
          <>
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture from this phone */}
              <img src={picture.url} alt="Your cheat meal" className="max-h-72 w-full rounded-2xl object-cover" />
              <div className="mt-2">{pick("Take another picture", `${SECONDARY} w-full`)}</div>
            </div>
            <div role="status">
              {reading === "busy" && <p className="text-sm text-muted">Looking at your food. This takes a few seconds.</p>}
              {reading === "no_food" && <p className="text-sm text-amber-300">We couldn&apos;t see any food in this picture. Take another one, or send it if {coach} can see it.</p>}
              {reading === "failed" && <p className="text-sm text-muted">{coach} will look at your picture and add the numbers.</p>}
              {reading === "done" && (
                <>
                  <p className="text-sm font-semibold tabular-nums-ui">
                    <span className="text-2xl font-bold tracking-tight">{Math.round(total.kcal).toLocaleString()}</span> kcal
                    <span className="font-normal text-muted"> · {Math.round(total.p)}g protein · {Math.round(total.c)}g carbs · {Math.round(total.f)}g fat</span>
                  </p>
                  <Foods foods={foods} />
                  <p className="mt-2 text-xs text-muted">This is our guess. Only {coach} can change it. If something&apos;s missing, say so below.</p>
                </>
              )}
            </div>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Anything {coach} should know?
              <input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="I also had a Coke" className={INPUT} />
            </label>
          </>
        )}
      </div>
    </Sheet>
  );
}

function Foods({ foods }: { foods: ExtraFood[] }) {
  return (
    <ul className="mt-3 divide-y divide-line rounded-2xl bg-panel px-4">
      {foods.map((food, i) => (
        <li key={i} className="py-3 text-sm">
          {food.name}
          <span className="mt-0.5 block text-xs text-muted tabular-nums-ui">
            {howMuch(food) && `${howMuch(food)} · `}{food.kcal} kcal · {Math.round(food.p)}P · {Math.round(food.c)}C · {Math.round(food.f)}F
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A cheat meal that was sent, and whether the coach has checked it. */
export function CheatMealSent({ request: r, coach, onTakenBack }: {
  request: FoodRequest;
  coach: string;
  /** Runs once it's taken back, so another picture can be sent. */
  onTakenBack: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const checked = r.status === "yes";
  const kcal = Math.round(addUp(r.foods).kcal);
  const was = Math.round(addUp(r.first_foods ?? []).kcal);

  async function takeBack() {
    setBusy(true);
    setProblem("");
    try {
      await cancelFoodRequest(r);
      await onTakenBack();
    } catch (e) {
      setProblem(message(e));
      setBusy(false);
    }
  }

  return (
    <section aria-label="Your cheat meal" role="status" className="rounded-2xl bg-panel p-5 text-sm">
      <p className={`font-semibold ${checked ? "text-accent" : ""}`}>{checked ? `✓ ${coach} checked your cheat meal` : `Waiting for ${coach} to check your cheat meal`}</p>
      <p className="mt-1 text-muted tabular-nums-ui">
        {!r.foods.length ? `${coach} will add the numbers from your picture.`
          : checked ? `${kcal.toLocaleString()} kcal${was && was !== kcal ? `, it was ${was.toLocaleString()}` : ""}. It's in your day.`
          : `About ${kcal.toLocaleString()} kcal. It already counts in your day.`}
      </p>
      {r.reply && <p className="mt-3 whitespace-pre-wrap break-words">“{r.reply}”</p>}
      {!checked && (
        <>
          <button type="button" disabled={busy} onClick={() => void takeBack()} className="mt-1 min-h-11 cursor-pointer font-medium text-muted hover:text-fg disabled:opacity-40">{busy ? "One moment..." : "Send another picture instead"}</button>
          <AlertsSwitch text={`Get an alert when ${coach} has checked it`} />
        </>
      )}
      {problem && <p role="alert" className="mt-2 text-rose-300">{problem}</p>}
    </section>
  );
}
