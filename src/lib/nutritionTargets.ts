export type DietSex = "male" | "female";
export type DietGoal = "cut" | "maintain" | "bulk";

export interface DietProfileInput {
  sex: DietSex;
  age: number;
  feet: number;
  inches: number;
  weightKg: number;
  activity: number;
  goal: DietGoal;
}

export interface ComputedNutritionTargets {
  tdee: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const DIET_PROFILE_STORAGE_KEY = "mesotrack_diet_profile_v1";

export function computeNutritionTargets(profile: DietProfileInput): ComputedNutritionTargets {
  const heightIn = Math.max(48, profile.feet * 12 + profile.inches);
  const heightCm = heightIn * 2.54;
  const bmr =
    profile.sex === "male"
      ? 10 * profile.weightKg + 6.25 * heightCm - 5 * profile.age + 5
      : 10 * profile.weightKg + 6.25 * heightCm - 5 * profile.age - 161;
  const tdee = Math.round(bmr * profile.activity);
  const goalDelta = profile.goal === "cut" ? -450 : profile.goal === "bulk" ? 250 : 0;
  const calories = Math.max(1300, tdee + goalDelta);
  return { tdee, calories, ...splitCalories(calories, profile) };
}

/** Shares calories out: protein by body weight, 23% fat, and the rest carbs. */
export function splitCalories(calories: number, { weightKg, goal }: Pick<DietProfileInput, "weightKg" | "goal">) {
  // Heavy people on few calories would otherwise get almost only protein.
  const protein = Math.round(Math.min(weightKg * (goal === "cut" ? 2.0 : 1.8), (calories * 0.4) / 4));
  const fat = Math.round(Math.max(40, (calories * 0.23) / 9));
  return { protein, fat, carbs: Math.max(80, Math.round((calories - protein * 4 - fat * 9) / 4)) };
}

export function readStoredDietTargets(): ComputedNutritionTargets | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DIET_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DietProfileInput>;
    if (!parsed.weightKg || !parsed.activity || !parsed.goal) return null;
    return computeNutritionTargets({
      sex: parsed.sex === "female" ? "female" : "male",
      age: Number(parsed.age) || 29,
      feet: Number(parsed.feet) || 5,
      inches: Number(parsed.inches) || 9,
      weightKg: Number(parsed.weightKg),
      activity: Number(parsed.activity),
      goal: parsed.goal === "cut" || parsed.goal === "bulk" ? parsed.goal : "maintain",
    });
  } catch {
    return null;
  }
}

export function clientDietStorageKey(clientId: string): string {
  return `${DIET_PROFILE_STORAGE_KEY}:client:${clientId}`;
}

export function readStoredDietProfileForClient(
  clientId: string,
  fallbackGoal: DietGoal = "maintain"
): DietProfileInput {
  const defaults: DietProfileInput = {
    sex: "male",
    age: 29,
    feet: 5,
    inches: 9,
    weightKg: 85,
    activity: 1.55,
    goal: fallbackGoal,
  };
  if (typeof window === "undefined") return defaults;
  try {
    const raw =
      window.localStorage.getItem(clientDietStorageKey(clientId)) ??
      window.localStorage.getItem(DIET_PROFILE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DietProfileInput>;
    return {
      sex: parsed.sex === "female" ? "female" : "male",
      age: Number(parsed.age) || defaults.age,
      feet: Number(parsed.feet) || defaults.feet,
      inches: Number(parsed.inches) || defaults.inches,
      weightKg: Number(parsed.weightKg) || defaults.weightKg,
      activity: Number(parsed.activity) || defaults.activity,
      goal:
        parsed.goal === "cut" || parsed.goal === "bulk" || parsed.goal === "maintain"
          ? parsed.goal
          : defaults.goal,
    };
  } catch {
    return defaults;
  }
}

export function writeStoredDietProfileForClient(
  clientId: string,
  profile: DietProfileInput
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(clientDietStorageKey(clientId), JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}
