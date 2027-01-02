import { NextResponse } from "next/server";
import { publicKey, sendAlert } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";

type Alert = { kind: "asked" | "ate" | "yes" | "no"; name: string; meal: string; link_id: string; devices: string[] };
type Given = { name: string; meal: string; on_date: string; devices: string[] };

const isId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/.test(id);
const none = () => NextResponse.json({ sent: 0 });
const onTop = (meal: string) => (meal === "Extra" ? "Extra meal" : meal);

/**
 * Alerts the other person about a cheat meal: `cheat` when the coach gave one, `id` when it was sent or checked.
 * The database decides who that is, and that it happens once.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!isId(body?.id) && !isId(body?.cheat)) return NextResponse.json({ error: "id" }, { status: 400 });
  if (!publicKey()) return none();
  const supabase = await createClient();

  if (isId(body.cheat)) {
    const { data } = await supabase.rpc("cheat_alert", { p_id: body.cheat });
    const given = (data as Given[] | null)?.[0];
    if (!given?.devices.length) return none();
    const day = new Date(given.on_date).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
    const sent = await sendAlert(given.devices, { title: `${given.name} gave you a cheat meal`, body: `${onTop(given.meal)}, ${day}. Take a picture of it in Diet on the day.`, url: "/app/diet", tag: body.cheat });
    return NextResponse.json({ sent });
  }

  const { data } = await supabase.rpc("food_alert", { p_id: body.id });
  const alert = (data as Alert[] | null)?.[0];
  if (!alert?.devices.length) return none();
  const sent = await sendAlert(alert.devices, alert.kind === "ate"
    ? { title: `${alert.name} sent a cheat meal`, body: `${onTop(alert.meal)}. Tap to check the numbers.`, url: `/coach/clients/${alert.link_id}?tab=diet`, tag: body.id }
    : { title: `${alert.name} checked your cheat meal`, body: `${onTop(alert.meal)}. Tap to see your day.`, url: "/app/diet", tag: body.id });
  return NextResponse.json({ sent });
}
