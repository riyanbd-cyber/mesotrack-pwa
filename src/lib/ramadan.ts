import { DISTRICT_ROWS } from "@/data/ramadanTimes";

export type RamadanSettings = {
  on: boolean;
  district: string;
  /** The first fast. The moon decides which. */
  start: string;
  train: "iftar" | "taraweeh";
  /** The Eid moon was seen. */
  eid?: boolean;
  /** Glasses since iftar. `night` is the day that evening began. */
  water?: { night: number; glasses: number };
};
export const START_DATES = ["2027-02-08", "2027-02-09"];
export const DEFAULT_RAMADAN: RamadanSettings = { on: false, district: "Dhaka", start: "2027-02-09", train: "taraweeh" };

const MINUTE = 60_000;
const DAY = 86_400_000;
/** Bangladesh is 6 hours ahead all year. All times here are Bangladesh times, wherever the phone is. */
const AHEAD = 6 * 60 * MINUTE;

/** Days are counted as whole numbers, so they're easy to add to. */
export const dayNumber = (now: number) => Math.floor((now + AHEAD) / DAY);
const numberOf = (date: string) => Date.parse(date) / DAY;
const at = (day: number, minutes: number) => day * DAY - AHEAD + minutes * MINUTE;
const FIRST_ROW = numberOf("2027-02-09");

export const DISTRICTS = DISTRICT_ROWS.map(([name, bangla]) => ({ name, bangla })).sort((a, b) => a.name.localeCompare(b.name));
const tables = new Map(
  DISTRICT_ROWS.map(([name, , sehri, earlier, iftar, later]) => {
    const run = (first: number, steps: string, sign: number) =>
      [...steps].reduce((list, step) => [...list, list[list.length - 1] + sign * Number(step)], [first]);
    return [name, { sehri: run(sehri, earlier, -1), iftar: run(iftar + 720, later, 1) }];
  })
);

/** 8 February isn't in the timetable. The next day's times are safe for it: sehri no later, iftar no earlier. */
export function timesOn(district: string, day: number) {
  const table = tables.get(district) ?? tables.get("Dhaka")!;
  const row = Math.min(29, Math.max(0, day - FIRST_ROW));
  return { sehri: at(day, table.sehri[row]), iftar: at(day, table.iftar[row]) };
}

export type RamadanView =
  /** `days` is how long until the first fast. */
  | { phase: "before"; days: number }
  /** Fasting: from the end of sehri to iftar. Night: from iftar to the end of the next sehri. `evening` is the day the evening belongs to. */
  | { phase: "fast" | "night"; fast: number; from: number; to: number; evening: number }
  | { phase: "over" };

export function ramadanView(settings: RamadanSettings, now: number): RamadanView {
  const today = dayNumber(now);
  const start = numberOf(settings.start);
  const last = start + 29;
  if (settings.eid || today > last) return { phase: "over" };
  const { sehri, iftar } = timesOn(settings.district, today);
  if (today < start - 1 || (today === start - 1 && now < iftar)) return { phase: "before", days: start - today };
  if (now < sehri) {
    return { phase: "night", fast: today - start + 1, from: timesOn(settings.district, today - 1).iftar, to: sehri, evening: today - 1 };
  }
  if (now < iftar) return { phase: "fast", fast: today - start + 1, from: sehri, to: iftar, evening: today };
  // After the 30th iftar there is no more sehri.
  if (today === last) return { phase: "over" };
  return { phase: "night", fast: today - start + 2, from: iftar, to: timesOn(settings.district, today + 1).sehri, evening: today };
}

/** Whether the day's meals are sehri, iftar and dinner. */
export function isFastingDay(settings: RamadanSettings | null, now = Date.now()) {
  if (!settings?.on || settings.eid) return false;
  const day = dayNumber(now) - numberOf(settings.start);
  return day >= 0 && day < 30;
}

/** When to eat and train on one evening. Sehri is the next morning. */
export function eveningTimes(settings: RamadanSettings, evening: number, training: boolean) {
  const { iftar } = timesOn(settings.district, evening);
  const { sehri } = timesOn(settings.district, evening + 1);
  const late = training && settings.train === "taraweeh";
  const five = 5 * MINUTE;
  return {
    iftar,
    workout: late ? at(evening, 21 * 60 + 30) : at(evening, 19 * 60),
    dinner: late ? at(evening, 22 * 60 + 30) : at(evening, 21 * 60 + 30),
    sehri: Math.floor((sehri - 45 * MINUTE) / five) * five,
    sehriEnds: sehri,
  };
}

export function fastDates(settings: RamadanSettings) {
  return Array.from({ length: 30 }, (_, i) => {
    const day = numberOf(settings.start) + i;
    return { fast: i + 1, day, ...timesOn(settings.district, day) };
  });
}

/** About a quarter of a litre each. */
export const glassesFor = (litres: number) => Math.min(12, Math.max(8, Math.round(litres * 4) || 8));

export const clock = (time: number) =>
  new Date(time).toLocaleTimeString("en-US", { timeZone: "Asia/Dhaka", hour: "numeric", minute: "2-digit" });
export const dateOf = (day: number, weekday: "short" | "long" = "short") =>
  new Date(day * DAY).toLocaleDateString("en-GB", { timeZone: "UTC", weekday, day: "numeric", month: "short" });
/** 0 is Sunday. */
export const weekdayOf = (day: number) => new Date(day * DAY).getUTCDay();

/** "2h 14m", and with seconds in the last ten minutes. */
export function timeLeft(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  if (seconds < 600) return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
  const minutes = Math.ceil(seconds / 60);
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
