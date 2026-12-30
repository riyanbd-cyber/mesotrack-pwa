import { computeNutritionTargets, type DietProfileInput } from "@/lib/nutritionTargets";

export interface DietProfile extends DietProfileInput {
  waistIn: number;
  neckIn: number;
  hipIn: number;
  /** Daily targets set by hand. They replace the calculated ones. `own` means the person chose them, not their coach. */
  targets?: { calories: number; protein: number; carbs: number; fat: number; own?: boolean };
}

export const DEFAULT_DIET_PROFILE: DietProfile = {
  sex: "male",
  age: 26,
  feet: 5,
  inches: 7,
  weightKg: 75,
  activity: 1.55,
  waistIn: 35,
  neckIn: 15,
  hipIn: 38,
  goal: "cut",
};

export function computeBodyStats(profile: DietProfile) {
  const heightIn = Math.max(48, profile.feet * 12 + profile.inches);
  const heightCm = heightIn * 2.54;
  const bmi = profile.weightKg / (heightCm / 100) ** 2;

  // Mifflin-St Jeor
  const bmr =
    10 * profile.weightKg + 6.25 * heightCm - 5 * profile.age + (profile.sex === "male" ? 5 : -161);

  // US Navy tape method (inches)
  let bodyFat = 18;
  if (profile.sex === "male" && profile.waistIn > profile.neckIn) {
    bodyFat =
      86.01 * Math.log10(profile.waistIn - profile.neckIn) - 70.041 * Math.log10(heightIn) + 36.76;
  } else if (profile.sex === "female" && profile.waistIn + profile.hipIn > profile.neckIn) {
    bodyFat =
      163.205 * Math.log10(profile.waistIn + profile.hipIn - profile.neckIn) -
      97.684 * Math.log10(heightIn) -
      78.387;
  }
  bodyFat = Math.max(4, Math.min(55, bodyFat));
  const fatMassKg = profile.weightKg * (bodyFat / 100);

  return {
    ...computeNutritionTargets(profile),
    ...profile.targets,
    bmi: bmi.toFixed(1),
    bmr: Math.round(bmr),
    bodyFat: bodyFat.toFixed(1),
    fatMassKg: fatMassKg.toFixed(1),
    leanMassKg: (profile.weightKg - fatMassKg).toFixed(1),
    waterL: (profile.weightKg * 0.04).toFixed(1),
  };
}
