import type { ExtraFood } from "@/lib/dietStore";
import { gramStep } from "@/lib/dietPlanEngine";
import { BD_LIST, searchFoods, type Food, type Unit } from "@/lib/foods";

/** One ml of cooking oil. */
const OIL_GRAMS = 0.92;
const OIL_KCAL = 8.13;
const GRAMS: Unit = { label: "g", grams: 1 };

const COOKED = /curry|bhuna|bhaj|\bfr(y|ied|ies)\b|bhorta|paratha|luchi|\bpuri\b|piyaju|beguni|\bchop\b|singara|samosa|jilapi|khichuri|biryani|polao|tehari|roast|korma|haleem|kabab|omelette|sobji|lau chingri|teler pitha|muri ghonto|shorshe|halua|jhalmuri|fuchka|patla dal/i;
/** Fat the food has before any oil goes in, per 100 g as cooked. The first match counts. */
const OWN_FAT: [RegExp, number][] = [
  [/paratha|luchi|\bpuri\b|singara|chop\b|beguni|jilapi|pitha|fries|halua|patla dal|eggplant|potato (bhorta|fry)|dal bhorta|cauliflower|\blau\b/i, 1],
  [/hilsa|ilish/i, 14],
  [/khichuri|biryani|polao|tehari|fried rice|noodles/i, 2.5],
  [/\begg\b|omelette/i, 9.5],
  [/with potato/i, 3],
  [/beef|mutton|duck|kabab/i, 6.5],
  [/roast|with skin/i, 8],
  [/pangash|malai/i, 6],
  [/chicken|liver|samosa/i, 3.5],
  [/fish|tilapia|rui|prawn|shutki|chola|haleem/i, 2.5],
];

/** About how many ml of cooking oil are in 1 g of a food. Zero for food that isn't cooked in oil. */
export function oilPerGram(name: string, fat: number): number {
  if (!COOKED.test(name)) return 0;
  const own = OWN_FAT.find(([is]) => is.test(name))?.[1] ?? 0.5;
  return Math.max(0, fat - own) / 100 / OIL_GRAMS;
}

/** A food on the plate while someone is checking it. */
export type PlateLine = {
  key: number;
  name: string;
  /** Per gram, without the cooking oil. */
  per: { kcal: number; p: number; c: number; f: number };
  units: Unit[];
  unit: Unit;
  grams: number;
  /** Our guess at the oil, in ml per gram. */
  oilPer: number;
  /** What the person set, in ml. Null while it's our guess. */
  oil: number | null;
};

/** How oily it looked, against an ordinary home version. */
export const OILY = [{ id: "less", label: "Almost dry", by: 0.6 }, { id: "normal", label: "Normal", by: 1 }, { id: "more", label: "Very oily", by: 1.4 }] as const;
export type Oily = (typeof OILY)[number]["id"];

type Seen = { name: string; kcal: number; p: number; c: number; f: number };
let nextKey = 1;

function build(name: string, grams: number, per100: Omit<Seen, "name">, oilPer: number, usedOil: number, units: Unit[], unit: Unit, oil: number | null): PlateLine {
  return {
    key: nextKey++, name, grams, oilPer, oil, units, unit,
    per: {
      kcal: Math.max(0, per100.kcal / 100 - usedOil * OIL_KCAL),
      p: per100.p / 100,
      c: per100.c / 100,
      f: Math.max(0, per100.f / 100 - usedOil * OIL_GRAMS),
    },
  };
}

const ours = (name: string) => BD_LIST.find((f) => f.name === name);
const small = (unit: Unit) => unit.label === "g" || unit.label === "ml";

/** One usual portion of a food from the list, or `count` of them. `measure` picks how, such as "bowl". */
export function lineOf(food: Food, count = 1, measure = ""): PlateLine {
  const units = [...food.units, GRAMS];
  // Chola and muri come in a bowl at iftar.
  const wanted = measure || (IFTAR.includes(food) ? "bowl" : "");
  const unit = (wanted && units.find((u) => u.label.split(" ").includes(wanted))) || units[0];
  const oil = oilPerGram(food.name, food.f);
  return build(food.name, unit.label === "g" && measure !== "g" ? 100 * count : unit.grams * count, food, oil, oil, units, unit, null);
}

/** A food seen in a photo. Pieces when the weight is close to a number of them, otherwise grams. */
export function lineSeen(seen: Seen & { grams: number }): PlateLine {
  const units = [...(ours(seen.name)?.units ?? []), GRAMS];
  const oil = oilPerGram(seen.name, seen.f);
  let grams = seen.grams;
  let unit = GRAMS;
  for (const u of units) {
    if (small(u)) continue;
    const step = u.grams < 60 ? 1 : 0.5;
    const n = Math.max(step, Math.round(seen.grams / u.grams / step) * step);
    if (Math.abs(n * u.grams - seen.grams) > seen.grams * 0.12) continue;
    unit = u;
    grams = n * u.grams;
    break;
  }
  return build(seen.name, grams, seen, oil, oil, units, unit, null);
}

/** A food that was saved before, to change it. */
export function lineSaved(food: ExtraFood): PlateLine {
  const [, count, measure] = food.amount?.match(/^([\d.]+) (?:× )?(.+)$/) ?? [];
  const known = ours(food.name);
  const units: Unit[] = food.grams ? [...(known?.units ?? []), GRAMS] : [{ label: "serving", grams: 100 }];
  const measured = units.find((u) => u.label === measure);
  const unit = measured ?? units[units.length - 1];
  // The saved grams are rounded, so a teaspoon would come back as 1.1.
  const grams = measured ? Number(count) * measured.grams : food.grams || 100;
  const per100 = { kcal: (food.kcal / grams) * 100, p: (food.p / grams) * 100, c: (food.c / grams) * 100, f: (food.f / grams) * 100 };
  const guess = known ? oilPerGram(known.name, known.f) : oilPerGram(food.name, per100.f);
  return build(food.name, grams, per100, guess, food.oil === undefined ? guess : food.oil / grams, units, unit, food.oil ?? null);
}

export const guessedOil = (line: PlateLine, oily: Oily) => Math.round(line.oilPer * line.grams * (OILY.find((o) => o.id === oily)?.by ?? 1));
export const oilOf = (line: PlateLine, oily: Oily) => (line.oilPer ? line.oil ?? guessedOil(line, oily) : 0);

/** How many of its unit: 3 pieces, 1.5 cups, 180 g. */
export const countOf = (line: PlateLine) => Math.round((line.grams / line.unit.grams) * (small(line.unit) ? 1 : 10)) / (small(line.unit) ? 1 : 10);

/** Another amount. Oil the person set grows and shrinks with the food. */
export function withCount(line: PlateLine, count: number): PlateLine {
  const grams = Math.min(5000, Math.max(0, count) * line.unit.grams);
  return { ...line, grams, oil: line.oil === null || !line.grams ? line.oil : Math.round((line.oil * grams) / line.grams) };
}

/** One step up or down: a piece, half a cup or bowl, or an easy number of grams. Never below one step. */
export function step(line: PlateLine, way: 1 | -1): PlateLine {
  const now = countOf(line);
  const by = small(line.unit)
    ? line.unit.label === "ml" ? 50 : gramStep(way > 0 ? now : now - 1, line.name)
    : /cup|bowl|plate|serving|glass|mug|curry|gravy/i.test(line.unit.label) ? 0.5 : 1;
  return withCount(line, Math.max(by, now + way * by));
}

const one = (n: number) => Math.round(n * 10) / 10;

/** The way a food on the plate is saved. */
export function toFood(line: PlateLine, oily: Oily): ExtraFood {
  const { grams, per, unit } = line;
  const oil = oilOf(line, oily);
  const n = countOf(line);
  return {
    name: line.name,
    ...(unit.label === "serving" && line.units.length === 1 ? n !== 1 && { amount: `${n} × serving` } : { grams: Math.round(grams) }),
    ...(unit.label === "ml" && { amount: `${n} ml` }),
    ...(!small(unit) && line.units.length > 1 && { amount: `${n} × ${unit.label}` }),
    ...(line.oilPer > 0 && { oil }),
    kcal: Math.round(per.kcal * grams + oil * OIL_KCAL),
    p: one(per.p * grams),
    c: one(per.c * grams),
    f: one(per.f * grams + oil * OIL_GRAMS),
  };
}

const named = (names: string[]) => names.flatMap((name) => BD_LIST.filter((f) => f.name === name));
/** Foods to tap, with the short name for the button. */
export const IFTAR = named(["Dates (khejur)", "Chola bhuna", "Piyaju", "Beguni", "Aloo chop", "Puffed rice (muri)", "Jilapi", "Haleem", "Boiled egg", "Singara", "Cucumber (shosha)", "Watermelon (tormuj)", "Lemon sherbet (lebur shorbot)"]);
export const EVERYDAY = named(["White rice (cooked)", "Atta roti / chapati", "Thin dal (patla dal)", "Chicken curry", "Beef bhuna / kala bhuna", "Rui / katla fish curry", "Boiled egg", "Potato bhorta (alu bhorta)", "Mixed vegetables (sobji / labra)", "Paratha", "Banana (kola)", "Milk tea with sugar (dudh cha)"]);
export const shortName = (food: Food) => food.name.replace(/ \(.*| \/ (?!katla).*/, "").replace("Rui / katla", "Rui");

const BANGLA = "০১২৩৪৫৬৭৮৯";
/** Reads "3 dates, chola and 2 beguni". Foods from `first` win when several fit. */
export function readFoods(text: string, foods: Food[], first: Food[]): { found: { food: Food; count: number; measure: string }[]; missed: string[]; listed: boolean } {
  const plain = text.replace(/[০-৯]/g, (d) => String(BANGLA.indexOf(d)));
  const parts = plain.split(/[,،;\n+&]|\s(?:and|ar|ও|আর|এবং)\s/i).map((t) => t.trim()).filter(Boolean);
  const found: { food: Food; count: number; measure: string }[] = [];
  const missed: string[] = [];
  let counted = false;
  for (const part of parts) {
    const [, number, word1, rest] = part.match(/^(\d+(?:\.\d+)?)?\s*(?:(?:x|×|টা|টি|ta|pcs?|pieces?|(g|gm|grams?|bowl|cup|plate|glass)(?:e?s)?)(?:\s+of)?(?=\s))?\s*(.*)$/i) ?? [];
    const measure = (word1 ?? "").toLowerCase().replace(/^g(m|rams?)?$/, "g");
    if (number || measure) counted = true;
    if (!rest) continue;
    const word = searchFoods(first, rest, 1)[0];
    // "chola" means the bhuna here, but "rice" shouldn't find puffed rice.
    const sure = word && searchFoods([{ ...word, words: word.words.slice(0, 1) }], rest, 1).length > 0;
    const food = sure ? word : searchFoods(foods, rest, 1)[0];
    if (food) found.push({ food, count: Math.min(measure === "g" ? 2000 : 20, Number(number) || (measure === "g" ? 100 : 1)), measure });
    else missed.push(rest);
  }
  return { found, missed, listed: parts.length > 1 || counted };
}

const GROUPS: [string, RegExp][] = [
  ["Drinks", /\btea\b|coffee|whole milk|toned milk|\bcola\b|lassi|borhani|sherbet|coconut water/i],
  ["Sweets", /jilapi|payesh|shemai|roshogolla|chomchom|kalojam|sandesh|mishti doi|pitha|naru|halua|chocolate|honey|^sugar|jaggery|condensed milk$|sweet biscuit/i],
  ["Fried food and snacks", /singara|samosa|piyaju|beguni|chop|fuchka|chotpoti|jhalmuri|fries|chips|chanachur|burger|pizza|shawarma|fried chicken|biscuit|noodles|luchi|dal puri|haleem|kabab|chola|muri\)|chira|khoi/i],
  ["Fruit and nuts", /banana|mango|jackfruit|guava|papaya|litchi|watermelon|pineapple|apple|orange|grapes|dates \(|pomegranate|hog plum|boroi|java plum|pomelo|sapodilla|custard apple|lemon|raisins|almond|peanut|cashew|walnut|coconut/i],
  ["Rice and bread", /rice|roti|paratha|bread|naan|khichuri|polao|biryani|tehari|panta|oats|corn flakes|pasta/i],
  ["Meat, fish and egg", /chicken|beef|mutton|duck|fish|hilsa|tilapia|pangash|prawn|shutki|egg(?!plant)|omelette|tuna|salmon/i],
  ["Dal, vegetables and more", /./],
];
const IFTAR_ORDER = ["Fried food and snacks", "Fruit and nuts", "Drinks", "Sweets"];

/** Everything on our own list that can be on a plate, in groups to look through. Iftar foods come first at iftar. */
export function foodGroups(iftar: boolean): { title: string; foods: Food[] }[] {
  const groups = GROUPS.map(([title]) => ({ title, foods: [] as Food[] }));
  for (const food of BD_LIST) {
    // Meat and fish are eaten cooked, and oil is counted in each food.
    if (/(meat|fish|chicken|beef|mutton|hilsa|salmon|prawns|egg|shak\)).*\braw\b|\boil\b|powder|\(dry\)$/i.test(food.name) && !/^oats/i.test(food.name)) continue;
    groups[GROUPS.findIndex(([, is]) => is.test(food.name))].foods.push(food);
  }
  const first = iftar ? IFTAR_ORDER : ["Rice and bread", "Meat, fish and egg", "Dal, vegetables and more"];
  const place = (title: string) => (first.includes(title) ? first.indexOf(title) : first.length);
  return groups.sort((a, b) => place(a.title) - place(b.title));
}
