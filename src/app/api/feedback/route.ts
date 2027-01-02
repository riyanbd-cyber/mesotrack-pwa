import { NextResponse, after } from "next/server";
import { CONTACT_EMAIL } from "@/lib/contact";
import { createClient } from "@/lib/supabase/server";

const WAIT_MS = 10_000;

/** Emails the site owner. Off until RESEND_API_KEY is set. The message is already saved, so a failure loses nothing. */
async function mail(from: string, body: string) {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(WAIT_MS),
      body: JSON.stringify({
        from: "Meso & Diet <feedback@mesoanddiet.com>",
        to: [CONTACT_EMAIL],
        reply_to: from,
        subject: `New feedback: ${body.replace(/\s+/g, " ").slice(0, 60)}`,
        text: `${body}\n\nFrom ${from}\nReply to this email to answer them.\n\nAll feedback: https://www.mesoanddiet.com/app/feedback`,
      }),
    });
    if (!res.ok) console.error("feedback email:", res.status);
  } catch (e) {
    console.error("feedback email:", e instanceof Error ? e.name : "unknown");
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null))?.body;
  const text = typeof body === "string" ? body.trim() : "";
  if (!text || text.length > 2000) return NextResponse.json({ error: "Write a message of up to 2,000 letters." }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { data: tell, error } = await supabase.rpc("send_feedback", { p_body: text });
  // P0001 is a message we wrote for people.
  if (error) return NextResponse.json({ error: error.code === "P0001" ? error.message : "That didn't send." }, { status: 400 });
  if (tell && user.email) after(() => mail(user.email!, text));
  return NextResponse.json({ ok: true });
}
