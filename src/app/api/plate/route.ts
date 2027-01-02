import { NextResponse } from 'next/server';
import { readPlate, type PlateFood } from '@/lib/plate';
import { createClient } from '@/lib/supabase/server';

export const maxDuration = 60;

const MAX_PHOTO = 2_000_000;

/** Off until there's an AI key. Then only the site owner sees it, until PLATE_PHOTOS is set to "on". */
const hasKey = () => Boolean(process.env.ANTHROPIC_API_KEY);
const forEveryone = () => process.env.PLATE_PHOTOS === 'on';

const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Whether to show the photo button, and how many photos this person has left. */
export async function GET() {
  if (!hasKey()) return reply({ on: false });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return reply({ on: forEveryone(), plan: 'guest', left: 0 });
  const { data, error } = await supabase.rpc('photo_allowance').single<{ plan: string; left_count: number; site_full: boolean }>();
  if (error || !data) return reply({ on: false });
  return reply({ on: forEveryone() || data.plan === 'owner', plan: data.plan, left: data.left_count, paused: data.site_full });
}

export async function POST(req: Request) {
  if (!hasKey()) return reply({ error: 'off' }, 404);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return reply({ error: 'signin' }, 401);

  const body = await req.json().catch(() => null);
  const photo: unknown = body?.photo;
  /** A cheat meal this is for. Those don't use up the person's own photos. */
  const cheat: unknown = body?.cheat;
  // Every JPEG starts with these letters in base64.
  if (typeof photo !== 'string' || photo.length > MAX_PHOTO || !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(photo)) {
    return reply({ error: 'photo' }, 400);
  }

  if (!forEveryone()) {
    const { data: owner } = await supabase.rpc('is_site_admin');
    if (!owner) return reply({ error: 'off' }, 404);
  }

  const { data: use, error } = await (typeof cheat === 'string'
    ? supabase.rpc('use_cheat_photo', { p_cheat: cheat, p_offset: Number(body.offset) || 0 })
    : supabase.rpc('use_photo')).single<{ scan_id: string | null; left_count: number; site_full: boolean }>();
  if (error || !use) return reply({ error: 'failed' }, 500);
  if (!use.scan_id) return reply({ error: use.site_full ? 'paused' : 'none_left' }, 429);

  let foods: PlateFood[] | undefined;
  try {
    foods = await readPlate(photo);
  } catch (err) {
    // The kind of problem only, never the photo or the person.
    console.error('plate photo:', err instanceof Error ? `${err.name} ${err.message.slice(0, 200)}` : 'unknown');
  }
  if (!foods?.length) {
    await supabase.rpc('give_photo_back', { p_scan: use.scan_id });
    return reply({ error: foods ? 'no_food' : 'failed' }, foods ? 422 : 502);
  }
  return reply({ foods, left: use.left_count });
}
