import { BD_FOODS, type FoodRow } from "@/data/bdFoods";

export type Unit = { label: string; grams: number };
/** kcal and macros are per 100 g. */
export type Food = {
  name: string;
  approx: boolean;
  local: boolean;
  kcal: number;
  p: number;
  c: number;
  f: number;
  units: Unit[];
  /** Words of the name, and of its other names, ready to search. */
  words: string[];
  otherWords: string[];
};

/** Folds common spellings together, so "aloo vorta" finds "alu bhorta". */
function toWords(text: string): string[] {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/bh/g, "v").replace(/sh/g, "s").replace(/ph/g, "f").replace(/ee/g, "i").replace(/oo/g, "u").replace(/z/g, "j")
    .replace(/([a-z])\1+/g, "$1")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

function toFood([rawName, kcal, p, c, f, units, aka]: FoodRow, local: boolean): Food {
  const name = rawName.replace(/ \(approx\.\)$/, "");
  return {
    name, local, kcal, p, c, f,
    approx: name !== rawName,
    units: units.map(([label, grams]) => ({ label, grams })),
    words: toWords(name),
    otherWords: toWords(aka ?? ""),
  };
}

export const BD_LIST: Food[] = BD_FOODS.map((row) => toFood(row, true));

/** The ways to measure a food. Grams always work. */
export const foodUnits = (food: Food): Unit[] => [...food.units, { label: "g", grams: 1 }];

let all: Promise<Food[]> | null = null;
/** Bangladeshi foods plus the big USDA list, downloaded once when someone first adds food. */
export function loadFoods(): Promise<Food[]> {
  all ??= fetch("/foods.json")
    .then((res) => {
      if (!res.ok) throw new Error("Couldn't load foods");
      return res.json() as Promise<FoodRow[]>;
    })
    .then((rows) => {
      const known = new Set(BD_LIST.map((f) => f.name.toLowerCase()));
      return [...BD_LIST, ...rows.filter((row) => !known.has(row[0].toLowerCase())).map((row) => toFood(row, false))];
    });
  all.catch(() => {
    all = null;
  });
  return all;
}

/** Rarely what people here are looking for, so these come after everything else. */
const LAST = /\b(pork|ham|bacon|wine|beer|liquor|vodka|whiskey|rum|alcoholic)\b/i;

/** Lower is a better match; null when a word isn't found. */
function score(food: Food, wanted: string[], position: number): number | null {
  // The Bangladeshi list is in order of how common a food is.
  let total = food.local ? position / 10 : 60 + food.words.length;
  for (const word of wanted) {
    const at = food.words.findIndex((w) => w.startsWith(word));
    if (at >= 0) total += Math.min(at, 6) * 4 + (food.words.includes(word) ? 0 : 15);
    else if (food.otherWords.some((w) => w.startsWith(word))) total += food.otherWords.includes(word) ? 5 : 20;
    else return null;
  }
  return total + (LAST.test(food.name) ? 200 : 0);
}

export function searchFoods(foods: Food[], query: string, limit = 30): Food[] {
  const wanted = toWords(query);
  if (!wanted.length) return [];
  return foods
    .flatMap((food, i) => {
      const s = score(food, wanted, i);
      return s === null ? [] : [{ food, s }];
    })
    .sort((a, b) => a.s - b.s)
    .slice(0, limit)
    .map(({ food }) => food);
}
