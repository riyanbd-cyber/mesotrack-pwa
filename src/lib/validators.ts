export function safeNumber(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function validateBodyWeightKg(value: unknown): number {
  const kg = safeNumber(value, NaN);
  if (!Number.isFinite(kg) || kg < 30 || kg > 300) {
    throw new Error("Body weight must be between 30 kg and 300 kg.");
  }
  return Math.round(kg * 10) / 10;
}

export function validateOilGrams(value: unknown): number {
  const g = safeNumber(value, NaN);
  if (!Number.isFinite(g) || g < 0 || g > 200) {
    throw new Error("Oil allowance must be between 0g and 200g.");
  }
  return Math.round(g);
}

export function computeMacroTargets(params: {
  weightKg: number;
  goal: "cut" | "maintain" | "bulk";
  oilGrams?: number;
}) {
  const w = validateBodyWeightKg(params.weightKg);
  const oil = validateOilGrams(params.oilGrams ?? 0);
  const multiplier = params.goal === "cut" ? 26 : params.goal === "bulk" ? 36 : 31;
  const calories = Math.max(1200, Math.round(w * multiplier));
  const protein = Math.round(w * 2.1);
  const fat = Math.max(35, Math.round(w * 0.8 + oil * 0.85));
  const carbs = Math.max(50, Math.round((calories - protein * 4 - fat * 9) / 4));
  return { calories, protein, carbs, fat };
}
