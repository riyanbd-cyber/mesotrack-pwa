import { NextResponse } from "next/server";
import { deviceId, publicKey, sealDevice } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";

const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The key a browser needs to turn on alerts, or null while they're switched off. */
export async function GET() {
  return reply({ key: publicKey() });
}

/** Turns alerts on for this phone or computer. */
export async function POST(req: Request) {
  const device = sealDevice(await req.json().catch(() => null));
  if (!device) return reply({ error: "device" }, 400);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return reply({ error: "signin" }, 401);
  const { error } = await supabase.rpc("save_push_device", { p_id: device.id, p_sealed: device.sealed });
  return error ? reply({ error: "failed" }, 502) : reply({ ok: true });
}

export async function DELETE(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.endpoint !== "string") return reply({ error: "device" }, 400);
  const supabase = await createClient();
  const { error } = await supabase.rpc("forget_push_device", { p_id: deviceId(body.endpoint) });
  return error ? reply({ error: "failed" }, 502) : reply({ ok: true });
}
