export type CoachRequest = {
  coachId: string;
  coachName: string;
  clientName: string;
  contact: string;
  goal: string;
  daysPerWeek: number;
  status: "pending" | "active";
  createdAt: string;
};
const STORAGE_KEY = "mesotrack_coach_request_v1";
export function getSavedCoachRequest(): CoachRequest | null {
  if (typeof window === "undefined") return null;
  try { const raw = window.localStorage.getItem(STORAGE_KEY); return raw ? (JSON.parse(raw) as CoachRequest) : null; } catch { return null; }
}
export function saveCoachRequest(req: CoachRequest): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(req)); } catch {}
}
export function clearCoachRequest(): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(STORAGE_KEY); } catch {}
}
