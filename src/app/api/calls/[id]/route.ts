import { createClient } from "@/lib/supabase/server";

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");

/** One call as a calendar file, with a reminder. The database only returns calls the signed-in person is part of. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Sign in first", { status: 401 });

  const { data: call } = await supabase.from("coach_calls").select("*").eq("id", id).eq("status", "booked").maybeSingle();
  if (!call) return new Response("Not found", { status: 404 });
  const { data: settings } = await supabase.from("coach_call_settings").select("meet_link").eq("coach_id", call.coach_id).maybeSingle();
  const meet = settings?.meet_link ?? "";

  const file = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Meso and Diet//Calls//EN", "BEGIN:VEVENT",
    `UID:${call.id}@mesoanddiet.com`, `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(call.starts_at)}`, `DTEND:${stamp(call.ends_at)}`,
    "SUMMARY:Coaching call (Meso & Diet)", ...(meet ? [`LOCATION:${meet}`, `URL:${meet}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Coaching call", "TRIGGER:-PT15M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
  return new Response(file, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="coaching-call.ics"', "Cache-Control": "private, no-store" },
  });
}
