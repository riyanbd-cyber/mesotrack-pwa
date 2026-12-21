import { createClient } from "@supabase/supabase-js";

export interface DietProfileCloud {
  sex?: "male" | "female";
  age?: number;
  feet?: number;
  inches?: number;
  weightKg?: number;
  activity?: number;
  waistIn?: number;
  neckIn?: number;
  hipIn?: number;
  goal?: "cut" | "maintain" | "bulk";
}

export interface FastedCheckInCloud {
  date: string;
  weightKg: number;
  waistIn: number;
}

export interface SessionProofCloud {
  dayLabel: string;
  totalSets: number;
  totalVolumeKg: number;
  savedAt: string;
}

function getBrowserSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function getAuthedUserId(): Promise<string | null> {
  try {
    const sb = getBrowserSupabase();
    if (!sb) return null;
    const { data } = await sb.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function syncDietProfileToCloud(profile: DietProfileCloud): Promise<boolean> {
  try {
    const sb = getBrowserSupabase();
    const userId = await getAuthedUserId();
    if (!sb || !userId) return false;
    const { error } = await sb.from("diet_profiles").upsert(
      {
        user_id: userId,
        profile,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function pullDietProfileFromCloud(): Promise<DietProfileCloud | null> {
  try {
    const sb = getBrowserSupabase();
    const userId = await getAuthedUserId();
    if (!sb || !userId) return null;
    const { data, error } = await sb
      .from("diet_profiles")
      .select("profile")
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !data?.profile) return null;
    return data.profile as DietProfileCloud;
  } catch {
    return null;
  }
}

export async function syncCheckInToCloud(entry: FastedCheckInCloud): Promise<boolean> {
  try {
    const sb = getBrowserSupabase();
    const userId = await getAuthedUserId();
    if (!sb || !userId) return false;
    const { error } = await sb.from("fasted_checkins").upsert(
      {
        user_id: userId,
        recorded_on: entry.date,
        weight_kg: entry.weightKg,
        waist_in: entry.waistIn,
      },
      { onConflict: "user_id,recorded_on" }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function syncSessionProofToCloud(proof: SessionProofCloud): Promise<boolean> {
  try {
    const sb = getBrowserSupabase();
    const userId = await getAuthedUserId();
    if (!sb || !userId) return false;
    const { error } = await sb.from("session_proofs").upsert(
      {
        user_id: userId,
        day_label: proof.dayLabel,
        total_sets: proof.totalSets,
        total_volume_kg: proof.totalVolumeKg,
        saved_at: proof.savedAt,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
    return !error;
  } catch {
    return false;
  }
}
