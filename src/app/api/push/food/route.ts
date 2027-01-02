import { NextResponse } from "next/server";
import { publicKey, sendAlert } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";

type Alert = { kind: "asked" | "ate" | "yes" | "no"; name: string; meal: string; link_id: string; devices: string[] };

const TEXT: Record<Alert["kind"], (a: Alert) => { title: string; body: string }> = {
  asked: (a) => ({ title: `${a.name} is asking you`, body: `Can I eat this? (${a.meal}) Tap to see the food and answer.` }),
  ate: (a) => ({ title: `${a.name} ate something else`, body: `${a.meal}. Tap to adjust the rest of the day.` }),
  yes: (a) => ({ title: `${a.name} answered`, body: `${a.meal}: your food and the rest of today are ready.` }),
  no: (a) => ({ title: `${a.name} answered`, body: `${a.meal}: please stay with your plan. Tap to see why.` }),
};

/** Alerts the other person about a food request. The database decides who that is, and that it happens once. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string" || !/^[0-9a-f-]{36}$/.test(body.id)) return NextResponse.json({ error: "id" }, { status: 400 });
  if (!publicKey()) return NextResponse.json({ sent: 0 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("food_alert", { p_id: body.id });
  const alert = (data as Alert[] | null)?.[0];
  if (error || !alert?.devices.length) return NextResponse.json({ sent: 0 });
  const toCoach = alert.kind === "asked" || alert.kind === "ate";
  const sent = await sendAlert(alert.devices, {
    ...TEXT[alert.kind](alert), url: toCoach ? `/coach/clients/${alert.link_id}?tab=diet` : "/app/diet", tag: body.id,
  });
  return NextResponse.json({ sent });
}
