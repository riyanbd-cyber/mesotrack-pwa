export type OnboardingGoal = 'Lose' | 'Maintain' | 'Gain';
export type OnboardingActivity = 'Lightly' | 'Moderately' | 'Highly';
export type OnboardingSex = 'Male' | 'Female' | 'Other';

export interface SavedOnboardingProfile {
  dob: string;
  sex: OnboardingSex;
  heightCm: number;
  weightKg: number;
  waistIn: number;
  neckIn: number;
  activity: OnboardingActivity;
  goal: OnboardingGoal;
}

export const ONBOARDING_STORAGE_KEY = 'meso_onboarding_profile_v1';
export const DEFAULT_ONBOARDING_PROFILE: SavedOnboardingProfile = {
  dob: '19 Aug, 1997', sex: 'Male', heightCm: 170, weightKg: 75,
  waistIn: 35, neckIn: 15, activity: 'Moderately', goal: 'Lose',
};

export function readOnboardingProfile(): SavedOnboardingProfile {
  if (typeof window === 'undefined') return DEFAULT_ONBOARDING_PROFILE;
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    return raw ? { ...DEFAULT_ONBOARDING_PROFILE, ...JSON.parse(raw) } : DEFAULT_ONBOARDING_PROFILE;
  } catch { return DEFAULT_ONBOARDING_PROFILE; }
}

export function writeOnboardingProfile(profile: SavedOnboardingProfile): void {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(profile)); } catch {}
}
