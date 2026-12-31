import { NextResponse } from 'next/server';
import { PROGRAMS } from '@/data/programs';
import { applyPlan, programPlan } from '@/lib/applyProgram';
import { createClient } from '@/lib/supabase/server';
import type { WorkoutTemplate } from '@/lib/templates';

const FETCH_SELECT = `
  id, name, is_active,
  schedule_days (
    id, schedule_id, day_index, day_type, title, notes,
    routine_slots (
      id, schedule_day_id, exercise_id, sort_order, rest_seconds, cue_override, video_url, client_note, client_note_new,
      prescribed_sets (
        id, routine_slot_id, set_number, set_type, target_reps_min, target_reps_max, target_load, target_rir
      )
    )
  )
`;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Whose plan to work on: your own, or a current client's. Null when that person isn't your client. */
async function planOwner(supabase: Supabase, userId: string, clientId: unknown): Promise<string | null> {
  if (!clientId || clientId === userId) return userId;
  const { data } = await supabase
    .from('coach_clients').select('client_id')
    .eq('coach_id', userId).eq('client_id', String(clientId)).eq('status', 'active').maybeSingle();
  return data?.client_id ?? null;
}

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // All at once: each trip to the database adds a noticeable wait.
  const wanted = new URL(req.url).searchParams.get('client') || user.id;
  const [owner, { data: allExercises, error: exErr }, { data: clients }, { data: found, error: scErr }, { data: myCoach }] = await Promise.all([
    planOwner(supabase, user.id, wanted),
    supabase.from('exercises').select('*').order('name'),
    supabase.from('coach_clients').select('client_id').eq('coach_id', user.id),
    supabase.from('workout_schedules').select(FETCH_SELECT).eq('user_id', wanted).order('created_at', { ascending: false }),
    supabase.from('coach_clients').select('id').eq('client_id', user.id).eq('status', 'active').limit(1),
  ]);
  if (!owner) return NextResponse.json({ error: 'Not your client' }, { status: 403 });
  if (exErr) return NextResponse.json({ error: exErr.message }, { status: 400 });
  // Coaches can also read their clients' own exercises: leave out everyone's but this person's.
  const others = new Set([user.id, ...(clients ?? []).map((c) => c.client_id)].filter((id) => id !== owner));
  const exercises = (allExercises ?? []).filter((e) => !others.has(e.user_id));

  if (scErr) return NextResponse.json({ error: scErr.message }, { status: 400 });

  let schedules = found;
  if (!schedules || schedules.length === 0) {
    const { data: sched } = await supabase
      .from('workout_schedules')
      .insert({ user_id: owner, name: '7-Day Custom Mesocycle', is_active: true })
      .select()
      .single();

    if (sched) {
      const days = [
        { day_index: 0, day_type: 'workout', title: 'Day 1 — Push' },
        { day_index: 1, day_type: 'workout', title: 'Day 2 — Pull' },
        { day_index: 2, day_type: 'workout', title: 'Day 3 — Legs' },
        { day_index: 3, day_type: 'workout', title: 'Day 4 — Upper' },
        { day_index: 4, day_type: 'workout', title: 'Day 5 — Lower' },
        { day_index: 5, day_type: 'workout', title: 'Day 6 — Accessories' },
        { day_index: 6, day_type: 'rest', title: 'Rest & Recovery' },
      ].map((d) => ({ ...d, schedule_id: sched.id, notes: '' }));

      const { data: insertedDays } = await supabase.from('schedule_days').insert(days).select();
      const firstDay = insertedDays?.find((d) => d.day_index === 0);
      const firstExId = exercises?.[0]?.id;

      if (firstDay && firstExId) {
        const { data: slot } = await supabase
          .from('routine_slots')
          .insert({ schedule_day_id: firstDay.id, exercise_id: firstExId, sort_order: 0, rest_seconds: 150 })
          .select()
          .single();
        if (slot) {
          await supabase.from('prescribed_sets').insert([
            { routine_slot_id: slot.id, set_number: 1, set_type: 'WK', target_reps_min: 8, target_reps_max: 12, target_rir: 2 },
            { routine_slot_id: slot.id, set_number: 2, set_type: 'WK', target_reps_min: 8, target_reps_max: 12, target_rir: 1 },
            { routine_slot_id: slot.id, set_number: 3, set_type: 'WK', target_reps_min: 8, target_reps_max: 12, target_rir: 1 },
          ]);
        }
      }

      const refreshed = await supabase
        .from('workout_schedules')
        .select(FETCH_SELECT)
        .eq('user_id', owner)
        .order('created_at', { ascending: false });
      schedules = refreshed.data ?? [];
    }
  }

  return NextResponse.json({ userId: user.id, exercises: exercises ?? [], schedules: schedules ?? [], coached: Boolean(myCoach?.length) });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();

  if (body.action === 'day_type') {
    const { error } = await supabase.from('schedule_days').update({ day_type: body.dayType }).eq('id', body.dayId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'add_slot') {
    const { data: slot, error } = await supabase
      .from('routine_slots')
      .insert({ schedule_day_id: body.dayId, exercise_id: body.exerciseId, sort_order: body.sortOrder, rest_seconds: 150 })
      .select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if (slot) {
      await supabase.from('prescribed_sets').insert([
        { routine_slot_id: slot.id, set_number: 1, set_type: 'WK', target_reps_min: 8, target_reps_max: 12, target_rir: 2 },
        { routine_slot_id: slot.id, set_number: 2, set_type: 'WK', target_reps_min: 8, target_reps_max: 12, target_rir: 1 },
      ]);
    }
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'update_day_label') {
      const nextTitle = body.title ?? body.label;
      const patch: Record<string, string> = { title: nextTitle };
      if (body.dayType) patch.day_type = body.dayType;
      const { error } = await supabase
        .from('schedule_days')
        .update(patch)
        .eq('id', body.dayId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

  if (body.action === 'update_exercise_name') {


    const name = String(body.name ?? '').trim();


    if (!name) return NextResponse.json({ error: 'Exercise name required' }, { status: 400 });


    const { error } = await supabase


      .from('exercises')


      .update({ name })


      .eq('id', body.exerciseId);


    if (error) return NextResponse.json({ error: error.message }, { status: 400 });


    return NextResponse.json({ ok: true });


  }


  if (body.action === 'swap_exercise') {
    const { error } = await supabase.from('routine_slots').update({
      // Notes are about the exercise that was here before.
      exercise_id: body.exerciseId, cue_override: null, video_url: null, client_note: null, client_note_new: false,
    }).eq('id', body.slotId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'delete_slot') {
    const { error: setsErr } = await supabase.from('prescribed_sets').delete().eq('routine_slot_id', body.slotId);
    if (setsErr) return NextResponse.json({ error: setsErr.message }, { status: 400 });
    const { error } = await supabase.from('routine_slots').delete().eq('id', body.slotId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'delete_set') {

    const { error: delErr } = await supabase

      .from('prescribed_sets')

      .delete()

      .eq('routine_slot_id', body.slotId)

      // Pages opened before an update still send the number.
      .eq(body.setId ? 'id' : 'set_number', body.setId ?? body.setNumber);

    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 400 });


    const { data: remaining, error: fetchErr } = await supabase

      .from('prescribed_sets')

      .select('id, set_number')

      .eq('routine_slot_id', body.slotId)

      .order('set_number', { ascending: true });

    if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 400 });


    for (let i = 0; i < (remaining ?? []).length; i++) {

      const row = remaining![i];

      const expected = i + 1;

      if (row.set_number !== expected) {

        const { error: reErr } = await supabase

          .from('prescribed_sets')

          .update({ set_number: expected })

          .eq('id', row.id);

        if (reErr) return NextResponse.json({ error: reErr.message }, { status: 400 });

      }

    }

    return NextResponse.json({ ok: true });

  }

  if (body.action === 'add_set') {
    const { error } = await supabase.from('prescribed_sets').insert({
      routine_slot_id: body.slotId, set_number: body.setNumber,
      set_type: ['W', 'WK', 'D', 'M', 'P'].includes(body.setType) ? body.setType : 'WK',
      target_reps_min: 8, target_reps_max: 12, target_rir: 1,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'update_set') {
    const { error } = await supabase.from('prescribed_sets').update(body.patch).eq('id', body.setId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'create_exercise') {
    const owner = await planOwner(supabase, user.id, body.clientId);
    if (!owner) return NextResponse.json({ error: 'Not your client' }, { status: 403 });
    const { data: created, error } = await supabase.from('exercises').insert({
      user_id: owner, name: body.name, muscle_group: body.muscleGroup,
      equipment: 'Custom', default_cue: 'Control eccentric, log RIR honestly.',
    }).select('id').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, id: created.id });
  }
  if (body.action === 'apply_program') {
    const owner = await planOwner(supabase, user.id, body.clientId);
    if (!owner) return NextResponse.json({ error: 'Not your client' }, { status: 403 });
    const program = PROGRAMS.find((p) => p.id === body.programId);
    if (!program) return NextResponse.json({ error: 'Unknown program' }, { status: 400 });
    const problem = await applyPlan(supabase, owner, programPlan(program));
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'apply_template') {
    const owner = await planOwner(supabase, user.id, body.clientId);
    if (!owner) return NextResponse.json({ error: 'Not your client' }, { status: 403 });
    const { data: saved } = await supabase
      .from('coach_templates').select('data').eq('id', body.templateId).eq('coach_id', user.id).eq('kind', 'workout').maybeSingle();
    const plan = saved?.data as WorkoutTemplate | undefined;
    if (!plan?.days) return NextResponse.json({ error: 'Unknown plan' }, { status: 400 });
    const problem = await applyPlan(supabase, owner, plan);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (['slot_tip', 'client_note', 'read_client_note'].includes(body.action)) {
    const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max) || null;
    const note = text(body.note, 500);
    const patch =
      body.action === 'slot_tip' ? { cue_override: text(body.tip, 500), video_url: text(body.video, 300) }
      : body.action === 'client_note' ? { client_note: note, client_note_new: Boolean(note) }
      : { client_note_new: false };
    // Nothing comes back when the exercise isn't theirs to change, or was removed.
    const { data: changed, error } = await supabase.from('routine_slots').update(patch).eq('id', body.slotId).select('id');
    if (error || !changed?.length) return NextResponse.json({ error: error?.message ?? 'Not found' }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  if (body.action === 'save_session') {
    const { data: session, error: sErr } = await supabase
      .from('workout_sessions')
      .insert({ user_id: user.id, schedule_day_id: body.dayId, status: 'completed' })
      .select().single();
    if (sErr || !session) return NextResponse.json({ error: sErr?.message || 'Session failed' }, { status: 400 });
    const rows = (body.sets as Array<Record<string, unknown>>).map((r) => ({ ...r, session_id: session.id }));
    let { error: lErr } = await supabase.from('logged_sets').insert(rows);
    // PGRST204: the sub_sets column hasn't been added yet, so save the main sets without drops.
    const dropsSkipped = lErr?.code === 'PGRST204' && rows.some((r) => 'sub_sets' in r);
    if (dropsSkipped) {
      const mainSets = rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'sub_sets')));
      ({ error: lErr } = await supabase.from('logged_sets').insert(mainSets));
    }
    if (lErr) {
      // Don't leave an empty workout behind: the app keeps the sets and will try again.
      await supabase.from('workout_sessions').delete().eq('id', session.id);
      return NextResponse.json({ error: lErr.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true, dropsSkipped });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
