import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/security";
import { SIDES } from "@/lib/silhouette";
import { createClient } from "@/lib/supabase/server";

/** Everything the app stores about the signed-in person, as a file. */
export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!checkRateLimit(`export:${ip}`, 10, 60_000)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [diet, workouts, coaching, messages, feedback, payments, checkIns, certificate, calls, answers, savedPlans, foodRequests, cheatMeals, notes] = await Promise.all([
    supabase.from("diet_data").select("key, value, updated_at").eq("user_id", user.id),
    supabase.from("workout_sessions").select("*, logged_sets(*)").eq("user_id", user.id),
    supabase.from("coach_clients").select("*").eq("client_id", user.id),
    supabase.from("coach_messages").select("body, created_at").eq("sender_id", user.id),
    supabase.from("feedback").select("body, created_at").eq("user_id", user.id),
    supabase.from("payment_claims").select("amount, trx_id, status, created_at").eq("client_id", user.id),
    supabase.from("coach_checkins").select("checked_on, photos, weight_kg, plan, energy, sleep, hunger, pain, note, created_at, reply, replied_at").eq("client_id", user.id),
    supabase.from("coach_certificates").select("kind, details, contact, title, issuer, number, link, expires_on, status, reason, sent_at").eq("coach_id", user.id),
    supabase.from("coach_calls").select("starts_at, ends_at, topic, status, created_at").eq("client_id", user.id),
    supabase.from("client_answers").select("injuries, health, avoid_foods, experience, days, place, updated_at").eq("client_id", user.id),
    supabase.from("coach_templates").select("kind, name, data, created_at").eq("coach_id", user.id),
    supabase.from("food_requests").select("on_date, meal_title, foods, first_foods, note, ate, status, fit, reply, created_at, answered_at, photo").eq("client_id", user.id),
    supabase.from("cheat_meals").select("on_date, meal_title, note, fit, created_at, sent_at, cancelled_at").eq("client_id", user.id),
    supabase.from("routine_slots").select("client_note, exercises(name), schedule_days!inner(workout_schedules!inner(user_id))")
      .not("client_note", "is", null),
  ]);
  // PGRST205: the table hasn't been created yet, so there is nothing in it.
  const extraFailed = [feedback, payments, checkIns, certificate, calls, answers, savedPlans, foodRequests, cheatMeals, notes].some((r) => r.error && r.error.code !== "PGRST205");
  if (extraFailed || diet.error || workouts.error || coaching.error || messages.error) {
    return NextResponse.json({ error: "Couldn't collect all of your data. Please try again." }, { status: 502 });
  }

  // A coach can also read their clients' notes: those belong in the client's file, not this one.
  type Note = { client_note: string; exercises: { name: string } | null; schedule_days: { workout_schedules: { user_id: string } } };
  const myNotes = ((notes.data ?? []) as unknown as Note[])
    .filter((n) => n.schedule_days.workout_schedules.user_id === user.id)
    .map((n) => ({ exercise: n.exercises?.name, note: n.client_note }));

  // Pictures don't fit in this file, so it holds private links to download them that work for a day.
  const paths = (checkIns.data ?? []).flatMap((c) => (c.photos ? SIDES.map((side) => `${c.photos}/${side}.jpg`) : []));
  const links = paths.length ? await supabase.storage.from("checkin-photos").createSignedUrls(paths, 86_400) : null;
  if (links?.error) return NextResponse.json({ error: "Couldn't collect all of your data. Please try again." }, { status: 502 });

  return NextResponse.json(
    { exported_at: new Date().toISOString(), email: user.email, diet: diet.data, workouts: workouts.data, coaching: coaching.data, messages: messages.data, feedback: feedback.data ?? [], payments: payments.data ?? [], check_ins: checkIns.data ?? [], check_in_pictures_for_one_day: links?.data.map((l) => l.signedUrl) ?? [], certificate: certificate.data ?? [], calls: calls.data ?? [], starting_answers: answers.data ?? [], saved_plans: savedPlans.data ?? [], food_requests: foodRequests.data ?? [], cheat_meals: cheatMeals.data ?? [], exercise_notes: myNotes },
    { headers: { "Content-Disposition": 'attachment; filename="meso-and-diet.json"' } }
  );
}
