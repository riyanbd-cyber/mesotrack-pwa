// Builds the food lists the Diet page searches.
//
//   node scripts/foods/build.mjs <survey json> <sr legacy json>
//
// Both files come from https://fdc.nal.usda.gov/download-datasets (public domain, CC0):
// FNDDS "surveyDownload.json" and "FoodData_Central_sr_legacy_food_json".
// Writes src/data/bdFoods.ts (Bangladeshi foods, part of the app) and public/foods.json (USDA, loaded on demand).
import fs from "node:fs";
import { DISHES, INGREDIENTS, LOCAL_INGREDIENTS, SIMPLE } from "./local.mjs";

const [surveyPath, legacyPath] = process.argv.slice(2);
const load = (path) => Object.values(JSON.parse(fs.readFileSync(path, "utf8")))[0];
const survey = load(surveyPath);
const legacy = load(legacyPath);

const r1 = (n) => Math.round(n * 10) / 10;
/** [kcal, protein, carbs, fat] per 100 g, or null when one is missing. */
function macros(food) {
  const out = [1008, 1003, 1005, 1004].map((id) => food.foodNutrients.find((n) => n.nutrient.id === id)?.amount);
  return out.some((v) => v == null) ? null : [Math.round(out[0]), ...out.slice(1).map((v) => r1(Math.max(0, v)))];
}

// ---------- Bangladeshi foods ----------
const parseUnits = (text) =>
  text.split(/, (?=[^)]*(?:\(|$))/).map((part) => {
    const [, label, grams] = part.match(/^(.+) ([\d.]+)$/);
    return [label, Number(grams)];
  });

const legacyByName = new Map(legacy.map((f) => [f.description, f]));
function ingredient(key) {
  if (LOCAL_INGREDIENTS[key]) return LOCAL_INGREDIENTS[key];
  const food = legacyByName.get(INGREDIENTS[key]);
  const values = food && macros(food);
  if (!values) throw new Error(`No USDA food for ingredient "${key}"`);
  return values;
}
function dish([name, bangla, aka, cooked, units, parts]) {
  const sum = [0, 0, 0, 0];
  for (const [key, grams] of Object.entries(parts)) ingredient(key).forEach((v, i) => (sum[i] += (v * grams) / 100));
  const per100 = sum.map((v) => (v / cooked) * 100);
  const label = name.endsWith("(approx.)") ? name : `${name} (approx.)`;
  return [label, Math.round(per100[0]), ...per100.slice(1).map(r1), parseUnits(units), `${bangla} ${aka}`.trim()];
}
const local = [
  ...SIMPLE.map(([name, bangla, aka, kcal, p, c, f, units]) => [name, kcal, p, c, f, parseUnits(units), `${bangla} ${aka}`.trim()]),
  ...DISHES.map(dish),
];

// ---------- USDA foods ----------
const SKIP_SURVEY = /baby|infant|formula|human milk|not included/i;
const SKIP_LEGACY = new Set([
  "Baby Foods", "American Indian/Alaska Native Foods", "Restaurant Foods", "Fast Foods", "Meals, Entrees, and Side Dishes",
]);
// Butchers' detail nobody logs: thousands of near-identical cuts.
const SKIP_CUTS = /trimmed to|separable|\b(choice|select|prime), |all grades|Alaska Native|Food Distribution Program|New Zealand|Australian|Industrial|\(USDA|commodity|mechanically|\bnfs\b.*recipe/i;
const BRAND = /\b(?!(?:USDA|NS|NFS|BBQ|UHT|UPC|USA|DHA|TV|RTE|RTF|RTD|RTH|XL)\b)[A-Z][A-Z'&.]{2,}\b/;

const clean = (name) =>
  name
    .replace(/,? ?\bNS as to [^,;)]+/g, "")
    .replace(/,? ?\bNFS\b/g, "")
    .replace(/, (with|without) added (vitamin|vitamins) [A-Z]( and vitamin [A-Z])?/g, "")
    .replace(/, (un)?enriched\b|, year round average|, \(Includes[^)]*\)/g, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .replace(/[ ,]+$/, "")
    .trim();

const BAD_UNIT = /quantity not specified|nlea|serving size|\bounce|\boz\b|\blb\b|pound|cubic inch|linear inch|yield|guideline|undetermined|racc|unit|container|package|guardian/i;
function units(food, isDrink) {
  const found = new Map();
  let ml = 0;
  for (const p of food.foodPortions ?? []) {
    let amount = Number(p.amount ?? 1) || 1;
    let label = p.portionDescription ?? p.modifier ?? "";
    const lead = label.match(/^(\d+(?:\.\d+)?) (.*)$/);
    if (p.portionDescription && lead) [amount, label] = [Number(lead[1]), lead[2]];
    const grams = p.gramWeight / amount;
    if (/^fl oz/.test(label)) ml = grams / 29.57;
    label = label.replace(/\([^)]*\)/g, "").replace(/\btbsp\b/, "tablespoon").replace(/\btsp\b/, "teaspoon").replace(/, NFS|, NS as to size/g, "").replace(/\s+/g, " ").replace(/[ ,]+$/, "").trim();
    if (!label || BAD_UNIT.test(label) || label.length > 28 || !(r1(grams) > 0) || found.has(label)) continue;
    found.set(label, r1(grams));
  }
  const spoon = found.get("tablespoon"), tea = found.get("teaspoon");
  if (spoon && !tea) found.set("teaspoon", r1(spoon / 3));
  if (tea && !spoon) found.set("tablespoon", r1(tea * 3));
  if (isDrink) {
    ml ||= (found.get("cup") ?? 0) / 240;
    if (ml) return [["glass", Math.round(ml * 250)], ...(found.has("cup") ? [["cup", found.get("cup")]] : []), ["ml", Math.round(ml * 100) / 100]];
  }
  const rank = (l) => (/spoon/.test(l) ? 3 : /cup/.test(l) ? 2 : /^(regular|medium)\b/.test(l) ? 0 : 1);
  return [...found].sort((a, b) => rank(a[0]) - rank(b[0])).slice(0, 5);
}
const DRINK = /^(milk|coffee|tea|soft drink|juice|fruit drink|water|beer|wine|smoothie|sport|energy)|juice$|milk, |drink/i;

const seen = new Set();
const usda = [];
function add(food, category) {
  const values = macros(food);
  const name = clean(food.description);
  const key = name.toLowerCase();
  if (!values || !name || name.length > 90 || seen.has(key)) return;
  seen.add(key);
  const liquid = /milk|coffee|tea$|drink|juice|water|beer|wine|liquor|smoothie|beverage|soda/i.test(category) && (DRINK.test(name) || !/dry|powder|instant/i.test(name)) && !/dry|powder|cheese|yogurt/i.test(name);
  usda.push([name, ...values, units(food, liquid)]);
}
for (const f of survey) {
  const category = f.wweiaFoodCategory?.wweiaFoodCategoryDescription ?? "";
  if (!SKIP_SURVEY.test(category) && !SKIP_SURVEY.test(f.description)) add(f, category);
}
for (const f of legacy) {
  const category = f.foodCategory?.description ?? "";
  if (SKIP_LEGACY.has(category) || SKIP_CUTS.test(f.description) || BRAND.test(f.description)) continue;
  add(f, category === "Beverages" ? "drink" : "");
}

fs.writeFileSync("public/foods.json", JSON.stringify(usda));
fs.writeFileSync(
  "src/data/bdFoods.ts",
  `// Made by scripts/foods/build.mjs from scripts/foods/local.mjs. Don't edit by hand.
/** Name, then kcal, protein, carbs and fat per 100 g, the ways to measure it (label, grams), and other names to find it by. */
export type FoodRow = [name: string, kcal: number, p: number, c: number, f: number, units: [string, number][], aka?: string];

export const BD_FOODS: FoodRow[] = [
${local.map((row) => `  ${JSON.stringify(row)},`).join("\n")}
];
`
);

// ---------- Checks ----------
for (const [name, kcal, p, c, f, u] of [...local, ...usda]) {
  if (![kcal, p, c, f].every(Number.isFinite) || p + c + f > 104) console.log("CHECK sums:", name, p, c, f);
  if (u.some(([l, g]) => !l || !(g > 0))) console.log("CHECK units:", name, JSON.stringify(u));
}
for (const [name, kcal, p, c, f] of local) {
  const fromMacros = 4 * p + 4 * c + 9 * f;
  if (Math.abs(fromMacros - kcal) > Math.max(20, kcal * 0.15)) console.log("CHECK kcal:", name, kcal, "vs", Math.round(fromMacros));
}
console.log(`${local.length} Bangladeshi, ${usda.length} USDA`);
