import { NextResponse } from "next/server";
import { checkRateLimit, requireSessionUser } from "@/lib/security";

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!checkRateLimit(`export:${ip}`, 10, 60_000)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { supabase, user } = await requireSessionUser();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [weights, workouts] = await Promise.all([
    supabase.from("weight_logs").select("*").eq("user_id", user.id),
    supabase.from("workout_logs").select("*").eq("user_id", user.id),
  ]);

  return NextResponse.json({
    exported_at: new Date().toISOString(),
    user_id: user.id,
    weight_logs: weights.data ?? [],
    workout_logs: workouts.data ?? [],
  });
}
