export type SetType = "W" | "WK" | "N" | "D" | "M" | "P";

export type Exercise = { id: string; name: string; muscle_group: string };
export type PrescribedSet = {
  id: string;
  set_number: number;
  set_type: SetType;
  target_reps_min: number;
  target_reps_max: number;
  target_load: number | null;
  target_rir: number | null;
};
export type RoutineSlot = {
  id: string;
  exercise_id: string;
  sort_order: number;
  /** The coach's tip for this exercise, and a video to watch. */
  cue_override?: string | null;
  video_url?: string | null;
  /** What the client wrote back, and whether the coach has yet to read it. */
  client_note?: string | null;
  client_note_new?: boolean;
  prescribed_sets: PrescribedSet[];
};
export type ScheduleDay = {
  id: string;
  day_index: number;
  day_type: "workout" | "rest" | "deload";
  title: string;
  routine_slots: RoutineSlot[];
};
export type Schedule = { id: string; is_active: boolean; schedule_days: ScheduleDay[] };

export const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const SPLITS = [
  "Push", "Pull", "Legs", "Upper", "Lower", "Accessories", "Full Body", "Chest & Back", "Chest & Tricep",
  "Back & Bicep", "Back & Tricep", "Arms & Shoulders", "Rest & Recovery", "Deload",
];
/** The split named in a day's title, e.g. "Day 1 — Push" gives "Push". */
export const splitOf = (title = "") =>
  SPLITS.reduce((best, s) => (title.includes(s) && s.length > best.length ? s : best), "");

export type SubSet = { load: string; reps: string };
export type SetLog = {
  load: string;
  reps: string;
  rir: string;
  partials: string;
  subs: SubSet[];
  done: boolean;
  /** When this set was sent with a finished workout. Finished sets are locked. */
  savedAt?: string;
  /** What "last time" was when this set was sent, so its comparison stays put. */
  last?: PrevSet;
};
export type WeekLogs = Record<string, SetLog>;

export type PrevSet = { load: number; reps: number; rir: number | null; subs?: { load: number; reps: number }[] };

export const EMPTY_LOG: SetLog = { load: "", reps: "", rir: "", partials: "", subs: [], done: false };

export const SET_TYPES: { id: SetType; label: string; short: string }[] = [
  { id: "WK", label: "Working set", short: "" },
  { id: "W", label: "Warm-up", short: "W" },
  { id: "D", label: "Drop set", short: "D" },
  { id: "M", label: "Myo-reps", short: "M" },
  { id: "P", label: "Partial reps", short: "P" },
];

export const setType = (set: PrescribedSet): SetType => (set.set_type === "N" ? "WK" : set.set_type || "WK");

export const LOAD_STEP_KG = 2.5;
const roundLoad = (kg: number) => Math.round(kg * 2) / 2;

/**
 * What to aim for: one more rep than last time, or more weight once the top of the range is reached.
 * A target weight set by hand, usually by a coach, always wins.
 */
export function suggestSet(set: PrescribedSet, prev?: PrevSet) {
  const rir = set.target_rir === null ? "" : String(set.target_rir);
  if (set.target_load) {
    const again = prev?.load === Number(set.target_load);
    return {
      load: String(set.target_load),
      reps: String(again ? Math.max(set.target_reps_min, Math.min(prev.reps + 1, set.target_reps_max)) : set.target_reps_min),
      rir,
    };
  }
  if (!prev) return { load: "", reps: String(set.target_reps_min), rir };
  const addWeight = prev.load > 0 && prev.reps >= set.target_reps_max;
  return {
    load: prev.load > 0 ? String(addWeight ? prev.load + LOAD_STEP_KG : prev.load) : "",
    reps: String(addWeight ? set.target_reps_min : prev.reps + 1),
    rir,
  };
}

/**
 * The numbers a set starts with, saved as they are by one tap on the tick: the same as last time.
 * What to try next comes from suggestSet and is only shown as a tip.
 */
export function startSet(set: PrescribedSet, prev?: PrevSet) {
  const aim = suggestSet(set, prev);
  if (!prev || (set.target_load && prev.load !== Number(set.target_load))) return aim;
  return { ...aim, load: prev.load > 0 ? String(prev.load) : "", reps: String(prev.reps) };
}

/** About 20% lighter than the drop before it. */
export function suggestDropLoad(mainLoad: string, subs: SubSet[], index: number): string {
  for (let i = index - 1; i >= -1; i--) {
    const above = Number(i === -1 ? mainLoad : subs[i].load);
    if (above > 0) return String(roundLoad(above * 0.8 ** (index - i)));
  }
  return "";
}

export function doneSubSets(type: SetType, log: SetLog) {
  if (type !== "D" && type !== "M") return [];
  return log.subs
    .filter((sub) => Number(sub.reps) > 0)
    .map((sub) => ({ load: Number(type === "M" ? log.load : sub.load) || 0, reps: Number(sub.reps) }));
}

export function setVolume(type: SetType, log: SetLog) {
  return [{ load: Number(log.load) || 0, reps: Number(log.reps) || 0 }, ...doneSubSets(type, log)].reduce(
    (sum, s) => sum + s.load * s.reps,
    0
  );
}

export const beatsLast = (log: SetLog, prev?: PrevSet) =>
  Boolean(prev) &&
  (Number(log.load) > prev!.load || (Number(log.load) === prev!.load && Number(log.reps) > prev!.reps));

export function readJson<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const OLD_PREV_KEY = "mesotrack_prev_sets_v1";

/** "Last time" numbers. The first account opened on a device takes over the ones saved by the older app. */
export function readPrev(key: string): Record<string, PrevSet> {
  const saved = readJson<Record<string, PrevSet> | null>(key, null);
  if (saved) return saved;
  const old = readJson<Record<string, PrevSet & { unit?: string }>>(OLD_PREV_KEY, {});
  const moved = Object.fromEntries(
    Object.entries(old).map(([id, p]) => [
      id,
      { load: p.unit === "lb" ? roundLoad(p.load * 0.45359237) : p.load, reps: p.reps, rir: p.rir },
    ])
  );
  writeJson(key, moved);
  try {
    localStorage.removeItem(OLD_PREV_KEY);
  } catch {}
  return moved;
}
