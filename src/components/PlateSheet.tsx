"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Counter from "@/components/Counter";
import PlatePhoto, { type PhotoAccess } from "@/components/PlatePhoto";
import Sheet from "@/components/Sheet";
import { INPUT, PRIMARY, Pills, SECONDARY } from "@/components/ui";
import type { ExtraFood, UsualMeal } from "@/lib/dietStore";
import { EXTRA } from "@/lib/foodRequests";
import { shrinkPhoto } from "@/lib/shrinkPhoto";
import { BD_LIST, loadFoods, searchFoods, type Food } from "@/lib/foods";
import {
  EVERYDAY, IFTAR, OILY, countOf, foodGroups, guessedOil, lineOf, lineSaved, lineSeen, oilOf, readFoods, shortName, step, toFood, withCount,
  type Oily, type PlateLine,
} from "@/lib/plateLines";

const MAX_LINES = 20;

const CHIP = "min-h-11 cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition";

type Picture = { blob: Blob; url: string };
/** The address is the picture itself, so there's nothing to clean up after. */
function jpeg(base64: string): Picture {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return { blob: new Blob([bytes], { type: "image/jpeg" }), url: `data:image/jpeg;base64,${base64}` };
}

/** What someone really ate: from a photo, by typing or by tapping. Everything can be changed before it's saved. */
export default function PlateSheet({ meals, startAt, saved, heading, coach, usual, onSave, onAsk, onClose }: {
  /** Meals this can take the place of. Empty when it can't. */
  meals: { id: string; title: string; hasPlate: boolean }[];
  startAt: string;
  /** The plate to change. Leave out for a new one. */
  saved?: ExtraFood[];
  heading?: string;
  /** The coach's name, when they decide. Then it's sent to them instead of saved. */
  coach?: string;
  usual: UsualMeal[];
  /** Returns what went wrong, or nothing when it's saved. */
  onSave?: (place: string, foods: ExtraFood[]) => string | undefined;
  onAsk?: (asked: { place: string; foods: ExtraFood[]; ate: boolean; note: string; photo: Blob | null }) => Promise<string | undefined>;
  onClose: () => void;
}) {
  const [lines, setLines] = useState<PlateLine[]>(() => (saved ?? []).map(lineSaved));
  const [oily, setOily] = useState<Oily>("normal");
  const [place, setPlace] = useState(startAt);
  const title = meals.find((m) => m.id === place)?.title;
  const [list, setList] = useState<"iftar" | "everyday">(() => (/iftar/i.test(title ?? "") ? "iftar" : "everyday"));
  const [query, setQuery] = useState("");
  /** Looking through the whole list. */
  const [more, setMore] = useState(false);
  const addBox = useRef<HTMLElement>(null);
  const [changing, setChanging] = useState<number | null>(null);
  const [foods, setFoods] = useState(BD_LIST);
  const [photos, setPhotos] = useState<PhotoAccess>({ on: false });
  const [fromPhoto, setFromPhoto] = useState(false);
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");
  const [picture, setPicture] = useState<Picture | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let gone = false;
    fetch("/api/plate")
      .then((res) => (res.ok ? res.json() : { on: false }))
      .then((access: PhotoAccess) => !gone && setPhotos(access), () => {});
    loadFoods().then((all) => !gone && setFoods(all), () => {});
    return () => {
      gone = true;
    };
  }, []);

  const quick = list === "iftar" ? IFTAR : EVERYDAY;
  const typed = query.trim();
  const read = useMemo(() => readFoods(typed, foods, quick), [typed, foods, quick]);
  const matches = useMemo(() => (typed && !read.listed ? searchFoods(foods, typed, 8) : []), [typed, read, foods]);

  const ready = lines.map((line) => toFood(line, oily));
  const total = ready.reduce((sum, f) => ({ kcal: sum.kcal + f.kcal, p: sum.p + f.p, oil: sum.oil + (f.oil ?? 0) }), { kcal: 0, p: 0, oil: 0 });
  const put = (next: PlateLine) => setLines((now) => now.map((line) => (line.key === next.key ? next : line)));
  const remove = (key: number) => setLines((now) => now.filter((line) => line.key !== key));

  function add(...added: PlateLine[]) {
    setProblem("");
    setLines((now) => {
      const next = [...now];
      for (const line of added) {
        const at = next.findIndex((l) => l.name === line.name);
        // Tapping piyaju again makes it two.
        if (at >= 0) next[at] = withCount(next[at], (next[at].grams + line.grams) / next[at].unit.grams);
        else if (next.length < MAX_LINES) next.push(line);
      }
      return next;
    });
    setQuery("");
  }

  /** Adds a food and keeps its button under the finger, though the plate above it grows. */
  function addInPlace(button: HTMLElement, food: Food) {
    const top = button.getBoundingClientRect().top;
    flushSync(() => add(lineOf(food)));
    const scroller = button.closest(".overflow-y-auto");
    if (scroller) scroller.scrollTop += button.getBoundingClientRect().top - top;
  }

  async function ask(ate: boolean) {
    setSending(true);
    setProblem((await onAsk?.({ place, foods: ready, ate, note: note.trim(), photo: picture?.blob ?? null })) ?? "");
    setSending(false);
  }

  const placed = meals.find((m) => m.id === place);
  return (
    <Sheet
      title={heading ?? (saved ? `Change your ${title?.toLowerCase() ?? "food"}` : coach ? "What is it?" : "What did you eat?")}
      onClose={onClose}
      top={
        lines.length > 0 && (
          <p role="status" className="mt-1 text-sm text-muted tabular-nums-ui">
            <span className="mr-1 text-2xl font-bold tracking-tight text-fg">{total.kcal.toLocaleString()}</span> kcal · {Math.round(total.p)}g protein
            {total.oil > 0 && ` · ${total.oil} ml oil`}
          </p>
        )
      }
      bottom={
        lines.length > 0 && (
          <div className="flex flex-col gap-3">
            {meals.length > 0 && !saved && (
              <div>
                <p className="mb-2 text-sm font-medium">{coach ? "Which meal is this for?" : "Which meal was this?"}</p>
                <div role="group" aria-label="Which meal was this?" className="flex gap-2 overflow-x-auto">
                  {[...meals, { id: EXTRA, title: "Extra" }].map((m) => (
                    <button
                      key={m.id} type="button" aria-pressed={place === m.id} onClick={() => setPlace(m.id)}
                      className={`${CHIP} shrink-0 ${place === m.id ? "bg-accent text-ink" : "bg-field text-fg hover:bg-fg/10"}`}
                    >
                      {m.title.split(" / ")[0]}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted">
                  {coach ? (placed ? "Takes the place of this meal today." : "On top of your planned meals.") : !placed ? "Added to your day. Your planned meals stay." : placed.hasPlate ? "Added to what you saved for this meal." : "Takes the place of this meal in today's plan."}
                </p>
              </div>
            )}
            {problem && <p role="alert" className="text-sm text-rose-300">{problem}</p>}
            {coach ? (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={sending} onClick={() => void ask(true)} className={SECONDARY}>I already ate it</button>
                <button type="button" disabled={sending} onClick={() => void ask(false)} className={PRIMARY}>{sending ? "Sending..." : "Ask my coach"}</button>
              </div>
            ) : (
              <button type="button" onClick={() => setProblem(onSave?.(place, ready) ?? "")} className={PRIMARY}>
                {saved ? "Save" : "Yes, this is right"}
              </button>
            )}
          </div>
        )
      }
    >
      <div className="flex flex-col gap-5 pb-2">
        {photos.on && !fromPhoto && (
          <PlatePhoto
            access={photos}
            onPhoto={(base64) => coach && setPicture(jpeg(base64))}
            onLeft={(left) => setPhotos((now) => ({ ...now, left }))}
            onFound={(found) => {
              setFromPhoto(true);
              add(...found.map(lineSeen));
            }}
          />
        )}

        {coach && (picture ? (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- a picture from this phone */}
            <img src={picture.url} alt="Your picture" className="h-20 w-20 rounded-xl object-cover" />
            <p className="min-w-0 flex-1 text-sm">
              {coach} will see this picture.
              <button type="button" onClick={() => setPicture(null)} className="block min-h-11 cursor-pointer text-left text-sm font-medium text-muted hover:text-fg">Remove picture</button>
            </p>
          </div>
        ) : (!photos.on || fromPhoto) && (
          <label className="block w-full cursor-pointer rounded-2xl border border-dashed border-line px-4 py-4 text-center text-sm font-medium text-accent focus-within:border-accent hover:bg-field">
            Take a picture for {coach}
            <span className="mt-0.5 block text-xs font-normal text-muted">If you like. Then add the foods below.</span>
            <input
              type="file" accept="image/*" className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  setPicture(jpeg(await shrinkPhoto(file, 1024)));
                } catch {
                  setProblem("We couldn't open that picture. Try another one.");
                }
              }}
            />
          </label>
        ))}

        {lines.length > 0 && (
          <section aria-label="On your plate">
            {fromPhoto && <p className="mb-2 text-sm text-muted">This is our guess from your photo. Change anything that&apos;s wrong.</p>}
            <ul className="divide-y divide-line rounded-2xl bg-panel px-4">
              {lines.map((line, i) => (
                <li key={line.key} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 pt-2">
                      <p className="text-sm font-medium">{line.name}</p>
                      <p className="mt-0.5 text-xs text-muted tabular-nums-ui">{ready[i].kcal} kcal · {Math.round(ready[i].p)}g protein</p>
                    </div>
                    <button type="button" aria-label={`Remove ${line.name}`} onClick={() => remove(line.key)} className="-mr-3 h-11 w-11 shrink-0 cursor-pointer text-lg text-muted hover:text-rose-300">×</button>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <label className="min-w-0 flex-1">
                      <span className="sr-only">Measure {line.name} in</span>
                      <select
                        value={line.unit.label}
                        onChange={(e) => {
                          const unit = line.units.find((u) => u.label === e.target.value) ?? line.unit;
                          const n = line.grams / unit.grams;
                          // A whole or half number of pieces, and the same weight in grams.
                          put(unit.grams < 2 ? { ...line, unit } : withCount({ ...line, unit }, Math.max(0.5, Math.round(n * 2) / 2)));
                        }}
                        className="h-11 w-full cursor-pointer truncate bg-transparent text-sm text-muted outline-none focus:text-fg"
                      >
                        {line.units.map((u) => <option key={u.label} value={u.label}>{u.label === "g" ? "grams" : u.label === "ml" || line.units.length === 1 ? u.label : `${u.label} (${u.grams}g)`}</option>)}
                      </select>
                    </label>
                    <Counter
                      label={`${line.name}, how many`} value={countOf(line)}
                      onLess={() => put(step(line, -1))} onMore={() => put(step(line, 1))} onType={(n) => n > 0 && put(withCount(line, n))}
                    />
                  </div>
                  {line.oilPer > 0 && (
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <p className="min-w-0 text-sm">
                        Oil in it
                        <span className="block text-xs text-muted">
                          {line.oil !== null && line.oil !== guessedOil(line, oily) ? `Yours. We guessed ${guessedOil(line, oily)} ml` : "Our guess, in ml"}
                        </span>
                      </p>
                      <Counter
                        key={oily}
                        label={`Oil in ${line.name}, in ml`} value={oilOf(line, oily)}
                        onLess={() => put({ ...line, oil: Math.max(0, oilOf(line, oily) - 1) })}
                        onMore={() => put({ ...line, oil: Math.min(200, oilOf(line, oily) + 1) })}
                        onType={(n) => put({ ...line, oil: Math.min(200, Math.max(0, Math.round(n))) })}
                      />
                    </div>
                  )}
                  {changing === line.key ? (
                    <Swap
                      foods={foods}
                      onClose={() => setChanging(null)}
                      onPick={(food) => {
                        const next = lineSeen({ ...food, grams: line.grams });
                        put({ ...next, key: line.key });
                        setChanging(null);
                      }}
                    />
                  ) : fromPhoto && (
                    <button type="button" onClick={() => setChanging(line.key)} className="cursor-pointer py-2 text-xs font-medium text-accent">Wrong food?</button>
                  )}
                </li>
              ))}
            </ul>
            {lines.some((line) => line.oilPer > 0) && (
              <div className="mt-4">
                <p className="text-sm font-medium">How oily was it?</p>
                <div className="-mx-2.5 mt-1 sm:mx-0">
                  <Pills
                    label="How oily was it?" options={OILY.map(({ id, label }) => ({ id, label }))} value={oily}
                    onChange={(id) => {
                      setOily(id);
                      setLines((now) => now.map((line) => ({ ...line, oil: null })));
                    }}
                  />
                </div>
              </div>
            )}
          </section>
        )}

        {coach && lines.length > 0 && (
          <label className="order-last flex flex-col gap-1.5 text-sm font-medium">
            Say something to {coach}
            <input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="I'm at a family dinner" className={INPUT} />
          </label>
        )}

        <section ref={addBox} aria-label="Add food" className="scroll-mt-3">
          <h3 className="mb-2 text-sm font-medium">{lines.length ? "Did we miss something?" : photos.on ? "Or type it" : "Type it"}</h3>
          <input
            type="search" aria-label="Type what you ate" placeholder={list === "iftar" ? "3 dates, chola, 2 beguni" : "2 roti, dal, chicken curry"}
            value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (read.found.length) add(...read.found.map((f) => lineOf(f.food, f.count, f.measure)));
            }}
            className={INPUT}
          />
          {typed && read.listed && (
            <div className="mt-2">
              {read.found.length > 0 && (
                <button type="button" onClick={() => add(...read.found.map((f) => lineOf(f.food, f.count, f.measure)))} className="w-full cursor-pointer rounded-xl bg-accent/10 px-4 py-3 text-left text-sm">
                  <span className="font-semibold text-accent">Add </span>
                  {read.found.map(({ food, count, measure }) => `${count}${measure ? ` ${measure}` : " ×"} ${shortName(food)}`).join(", ")}
                </button>
              )}
              {read.missed.length > 0 && <p className="mt-2 px-2 text-xs text-muted">Not found: {read.missed.join(", ")}</p>}
            </div>
          )}
          {matches.map((food) => <Row key={food.name} food={food} onPick={() => add(lineOf(food))} />)}
          {typed && !read.listed && !matches.length && <p className="px-2 py-3 text-sm text-muted">Nothing found. Try another spelling.</p>}

          {!typed && (
            <>
              <div className="-mx-2.5 mb-2 mt-3 sm:mx-0">
                <Pills label="Foods to tap" options={[{ id: "everyday", label: "Everyday" }, { id: "iftar", label: "Iftar" }]} value={list} onChange={setList} />
              </div>
              <div className="flex flex-wrap gap-2">
                {quick.map((food) => {
                  const on = lines.find((line) => line.name === food.name);
                  return (
                    <button key={food.name} type="button" aria-label={`Add ${shortName(food)}`} onClick={(e) => addInPlace(e.currentTarget, food)} className={`${CHIP} ${on ? "bg-accent/15 text-fg" : "bg-panel text-fg hover:bg-field"}`}>
                      {shortName(food)} <span className="text-accent">{on && on.unit.grams > 1 ? countOf(on) : "+"}</span>
                    </button>
                  );
                })}
                <button
                  type="button" aria-expanded={more}
                  onClick={() => {
                    flushSync(() => setMore(!more));
                    if (!more) addBox.current?.scrollIntoView({ block: "start" });
                  }}
                  className={`${CHIP} border border-accent text-accent hover:bg-accent/10`}
                >
                  {more ? "Fewer foods" : "More foods"}
                </button>
              </div>
              {more && (
                <div className="mt-4">
                  <p className="text-xs text-muted">Tap a food to add it. Can&apos;t see yours? Type its name above to search thousands more.</p>
                  {foodGroups(list === "iftar").map((group) => (
                    <details key={group.title} className="border-b border-line">
                      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-sm font-medium">
                        {group.title}
                        <span className="text-muted tabular-nums-ui">{group.foods.length} <span aria-hidden="true">⌄</span></span>
                      </summary>
                      <div className="pb-2">
                        {group.foods.map((food) => {
                          const on = lines.find((line) => line.name === food.name);
                          return <Row key={food.name} food={food} added={on && `${countOf(on)} × ${on.unit.label}`} onPick={(button) => addInPlace(button, food)} />;
                        })}
                      </div>
                    </details>
                  ))}
                </div>
              )}
              {usual.length > 0 && (
                <>
                  <p className="mb-2 mt-4 text-xs text-muted">Your usual meals</p>
                  <div className="flex flex-wrap gap-2">
                    {usual.map((meal) => (
                      <button key={meal.name} type="button" onClick={() => add(...meal.foods.map(lineSaved))} className={`${CHIP} bg-panel hover:bg-field`}>
                        {meal.name} <span className="text-accent">+</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </Sheet>
  );
}

function Row({ food, added, onPick }: { food: Food; added?: string; onPick: (button: HTMLElement) => void }) {
  const one = lineOf(food);
  return (
    <button type="button" onClick={(e) => onPick(e.currentTarget)} className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl px-2 py-3 text-left text-sm hover:bg-field">
      <span className="min-w-0">
        {food.name}
        {added && <span className="block text-xs font-medium text-accent">✓ Added, {added}</span>}
      </span>
      <span className="shrink-0 text-right text-xs text-muted tabular-nums-ui">
        {toFood(one, "normal").kcal} kcal
        <span className="block">{one.unit.label === "g" ? "100 g" : `1 × ${one.unit.label}`}</span>
      </span>
    </button>
  );
}

function Swap({ foods, onPick, onClose }: { foods: Food[]; onPick: (food: Food) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  return (
    <div className="mt-2">
      <input type="search" aria-label="Search for the right food" placeholder="What is it?" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} className={INPUT} />
      {searchFoods(foods, query, 6).map((food) => (
        <button key={food.name} type="button" onClick={() => onPick(food)} className="block w-full cursor-pointer rounded-lg px-2 py-3 text-left text-sm hover:bg-field">{food.name}</button>
      ))}
      <button type="button" onClick={onClose} className="cursor-pointer py-2 text-xs font-medium text-muted hover:text-fg">Keep it as it is</button>
    </div>
  );
}
