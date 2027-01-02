import { useEffect, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import type { MacroTargets, PlanFood, PlanMeal } from "@/lib/dietPlanEngine";
import type { DietProfile } from "@/lib/dietProfile";
import type { RamadanSettings } from "@/lib/ramadan";

/**
 * Diet data lives in this browser first and is copied to the account (table `diet_data`).
 * Changes made offline are marked dirty and sent when the connection returns.
 * Each account has its own copy here; people who aren't signed in use the "guest" copy.
 */
/** `amount` is how the person measured it, e.g. "2 × medium". Without it, grams are shown. */
export type ExtraFood = {
  name: string;
  amount?: string;
  grams?: number;
  /** Cooking oil in it, in ml. Already part of the calories and fat. */
  oil?: number;
  kcal: number;
  p: number;
  c: number;
  f: number;
};
/** A food to eat instead of a planned one. `was` and `wasGrams` say which, in case the plan changes. */
export type Swap = PlanFood & { was: string; wasGrams: number };
/** By planned item. A word instead of a food is from before people could pick any food. */
export type Swaps = Record<string, Swap | string>;
export type DietDay = {
  eaten?: Record<string, boolean>;
  /** What each ticked item was, so it stays the same when the plan changes. */
  ate?: Record<string, ExtraFood>;
  /** Swaps for this day only. */
  swaps?: Swaps;
  extra?: ExtraFood[];
  /** What was eaten instead of a whole planned meal, by meal. */
  plates?: Record<string, ExtraFood[]>;
  /** New portions for the rest of the day, to make up for what was eaten. By planned item. */
  fit?: Record<string, { name: string; from: number; to: number; /** Decided by the coach. */ coach?: true }>;
  /** Food requests already worked into this day: 1 the food, 2 the coach's answer too. */
  asked?: Record<string, 1 | 2>;
  /** Keep the planned portions today, whatever was eaten. */
  keep?: boolean;
  weightKg?: string;
  waistIn?: string;
  /** Only in USUAL_KEY. */
  usual?: UsualMeal[];
};
/** Foods someone eats together often, saved under a name to add in one tap. */
export type UsualMeal = { name: string; foods: ExtraFood[] };
/**
 * Usual meals are kept in a day that doesn't exist (weeks start at 1), because the database only
 * accepts the keys it knows and one unknown key would stop everything else from saving.
 */
export const USUAL_KEY = "day:0:1";
/** The database refuses entries over 8 KB. Bangla letters take 3 bytes, and it adds spaces. */
export const dayFits = (day: DietDay) => new TextEncoder().encode(JSON.stringify(day)).length < 6500;
export const usualFits = (usual: UsualMeal[]) => new TextEncoder().encode(JSON.stringify(usual)).length < 6500;
/** Meals written by a coach. While it's locked, only the coach can change them or the targets. */
export type CoachPlan = {
  meals: PlanMeal[];
  coachName: string;
  note: string;
  locked: boolean;
  sentAt: string;
  /** The targets the meals were made for. */
  targets: MacroTargets;
  /** Coaching is over: the client keeps the plan and may change or remove it. */
  ended?: boolean;
};

export type DietKey = "profile" | "plan" | "weeks" | "ramadan" | `swaps:${number}` | `day:${number}:${number}`;
type ValueOf<K extends DietKey> = K extends "profile"
  ? DietProfile
  : K extends "plan"
  ? CoachPlan
  : K extends "weeks"
    ? number[]
    : K extends "ramadan"
    ? RamadanSettings
    : K extends `swaps:${number}`
      ? Swaps
      : DietDay;

type Data = Record<string, unknown>;
type Saved = { data: Data; dirty: string[] };

export type SyncStatus = "guest" | "saving" | "saved" | "device";
export type DietSnapshot = {
  /** loading: still finding out what this person has. error: couldn't reach their account. */
  phase: "loading" | "ready" | "error";
  sync: SyncStatus;
  data: Data;
};

const PREFIX = "mesotrack_diet_v2:";
const LAST_USER_KEY = "mesotrack_diet_last_user";
const GUEST = "guest";
const INITIAL: DietSnapshot = { phase: "loading", sync: "saving", data: {} };

let owner: string | null = null;
let saved: Saved = { data: {}, dirty: [] };
let snapshot: DietSnapshot = INITIAL;
let timer: ReturnType<typeof setTimeout> | undefined;
let queue: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function emit(patch: Partial<DietSnapshot> = {}) {
  snapshot = { ...snapshot, ...patch, data: saved.data };
  listeners.forEach((fn) => fn());
}

function read(name: string): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFIX + name) ?? "null");
    if (raw?.data && Array.isArray(raw.dirty)) return raw;
  } catch {}
  return { data: {}, dirty: [] };
}

function write(name: string, value: Saved): boolean {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const isEmpty = (data: Data) => Object.values(data).every((v) => v == null);

/** Moves data saved by the previous version of the Diet page into the guest copy, once. */
function importOldData() {
  const parse = (key: string) => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  };
  const oldKeys = Object.keys(localStorage).filter((k) =>
    /^mesotrack_diet_(plan_v1|weeks_v1|(log|swaps|checkin)_week_\d+)$/.test(k)
  );
  if (!oldKeys.length) return;

  const data: Data = {};
  const profile = parse("mesotrack_diet_plan_v1");
  if (profile) data.profile = profile;
  const weeks = parse("mesotrack_diet_weeks_v1");
  if (Array.isArray(weeks) && weeks.length > 1) data.weeks = weeks;

  for (const key of oldKeys) {
    const match = key.match(/_(log|swaps|checkin)_week_(\d+)$/);
    const value = match && parse(key);
    if (!match || !value) continue;
    const [, kind, week] = match;
    if (kind === "swaps") {
      if (Object.keys(value).length) data[`swaps:${week}`] = value;
      continue;
    }
    for (const [day, entry] of Object.entries(value as Record<string, object>)) {
      if (!entry || !Object.keys(entry).length) continue;
      const id = `day:${week}:${day}`;
      data[id] = { ...(data[id] as DietDay), ...(kind === "log" ? { eaten: entry } : entry) };
    }
  }

  const guest = read(GUEST);
  if (write(GUEST, { data: { ...data, ...guest.data }, dirty: [] })) {
    oldKeys.forEach((k) => localStorage.removeItem(k));
  }
}

/** First sign-in on this device: carry over what was entered before signing in. */
function adoptGuestData() {
  if (!owner || owner === GUEST || !isEmpty(saved.data)) return;
  const guest = read(GUEST);
  if (isEmpty(guest.data)) return;
  saved = { data: guest.data, dirty: Object.keys(guest.data) };
  if (write(owner, saved)) localStorage.removeItem(PREFIX + GUEST);
}

/** Returns false when the account couldn't be updated; the changes stay dirty. */
async function push(uid: string): Promise<boolean> {
  const sending = saved.dirty.map((key) => ({ key, value: saved.data[key] ?? null }));
  if (!sending.length) return true;
  const updated_at = new Date().toISOString();
  const { error } = await createClient()
    .from("diet_data")
    .upsert(
      sending.map((row) => ({ ...row, user_id: uid, updated_at })),
      { onConflict: "user_id,key" }
    );
  if (error || owner !== uid) return false;
  // Values are replaced, never mutated, so identity tells whether a key changed while sending.
  const sent = new Map(sending.map((row) => [row.key, row.value]));
  saved = {
    ...saved,
    dirty: saved.dirty.filter((key) => !sent.has(key) || (saved.data[key] ?? null) !== sent.get(key)),
  };
  write(uid, saved);
  return true;
}

async function syncNow(pull: boolean) {
  const uid = owner;
  if (!uid || uid === GUEST) return;
  if (saved.dirty.length) emit({ sync: "saving" });
  try {
    let ok = await push(uid);
    if (owner !== uid) return;

    if (pull) {
      const { data: rows, error } = await createClient().from("diet_data").select("key, value").eq("user_id", uid);
      if (owner !== uid) return;
      // PGRST205: the table hasn't been created yet, so keep working on this device.
      const tableMissing = error?.code === "PGRST205";
      if (error && !tableMissing) {
        emit({ sync: "device", phase: isEmpty(saved.data) ? "error" : "ready" });
        return;
      }
      if (rows) {
        const data = { ...saved.data };
        for (const { key, value } of rows) {
          if (!saved.dirty.includes(key)) data[key] = value;
        }
        saved = { ...saved, data };
        write(uid, saved);
      }
      adoptGuestData();
      ok = tableMissing ? false : await push(uid);
      if (owner !== uid) return;
    }
    emit({ phase: "ready", sync: !ok ? "device" : saved.dirty.length ? "saving" : "saved" });
  } catch {
    if (owner === uid) emit({ sync: "device", phase: isEmpty(saved.data) ? "error" : "ready" });
  }
}

/** Syncs run one at a time, so an older download can never overwrite a newer change. */
function sync(pull: boolean): Promise<void> {
  queue = queue.then(() => syncNow(pull));
  return queue;
}

/** Works out whose data to show. Safe to call again, e.g. after signing in. */
export async function openDietStore() {
  importOldData();
  let uid: string | null = null;
  try {
    const { data } = await createClient().auth.getSession();
    uid = data.session?.user.id ?? null;
  } catch {}
  if (!uid && !navigator.onLine) uid = localStorage.getItem(LAST_USER_KEY);

  const next = uid ?? GUEST;
  if (next !== owner) {
    clearTimeout(timer);
    owner = next;
    saved = read(next);
    snapshot = INITIAL;
  }
  if (uid) {
    try {
      localStorage.setItem(LAST_USER_KEY, uid);
    } catch {}
    emit({ phase: saved.data.profile ? "ready" : snapshot.phase === "ready" ? "ready" : "loading" });
    await sync(true);
  } else {
    localStorage.removeItem(LAST_USER_KEY);
    emit({ phase: "ready", sync: "guest" });
  }
}

/** Saves on this device straight away, then to the account. False if the device refused to save. */
export function setDietValues(values: { [K in DietKey]?: ValueOf<K> | null }): boolean {
  if (!owner) return false;
  const keys = Object.keys(values);
  saved = {
    data: { ...saved.data, ...values },
    dirty: owner === GUEST ? [] : Array.from(new Set([...saved.dirty, ...keys])),
  };
  const stored = write(owner, saved);
  emit(owner === GUEST ? {} : { sync: "saving" });
  if (owner !== GUEST) {
    clearTimeout(timer);
    timer = setTimeout(() => void sync(false), 600);
  }
  return stored;
}

/** Null deletes it. */
export function setDietValue<K extends DietKey>(key: K, value: ValueOf<K> | null): boolean {
  return setDietValues({ [key]: value } as Parameters<typeof setDietValues>[0]);
}

export function deleteDietWeek(week: number, remainingWeeks: number[]) {
  const values: Record<string, unknown> = { weeks: remainingWeeks };
  for (const key of Object.keys(saved.data)) {
    if (key === `swaps:${week}` || key.startsWith(`day:${week}:`)) values[key] = null;
  }
  setDietValues(values as Parameters<typeof setDietValues>[0]);
}

export function getDietValue<K extends DietKey>(data: Data, key: K): ValueOf<K> | null {
  return (data[key] as ValueOf<K> | null | undefined) ?? null;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useDietStore(): DietSnapshot {
  useEffect(() => {
    void openDietStore();

    const onVisible = () => {
      if (document.visibilityState === "visible") void openDietStore();
      else if (saved.dirty.length) void sync(false);
    };
    const onOnline = () => void openDietStore();
    // Another tab saved: take its copy.
    const onStorage = (e: StorageEvent) => {
      if (owner && e.key === PREFIX + owner && e.newValue) {
        saved = read(owner);
        emit();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    window.addEventListener("storage", onStorage);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return useSyncExternalStore(subscribe, () => snapshot, () => INITIAL);
}
