'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type Exercise = {
  id: string;
  name: string;
  muscle_group: string;
  equipment: string;
  default_cue: string;
};

type PrescribedSet = {
  id: string;
  routine_slot_id: string;
  set_number: number;
  set_type: 'W' | 'N' | 'D' | 'M';
  target_reps_min: number;
  target_reps_max: number;
  target_load: number | null;
  target_rir: number | null;
};

type RoutineSlot = {
  id: string;
  schedule_day_id: string;
  exercise_id: string;
  sort_order: number;
  rest_seconds: number;
  cue_override: string | null;
  prescribed_sets: PrescribedSet[];
};

type ScheduleDay = {
  id: string;
  schedule_id: string;
  day_index: number;
  day_type: 'workout' | 'rest' | 'deload';
  title: string;
  notes: string;
  routine_slots: RoutineSlot[];
};

type Schedule = {
  id: string;
  name: string;
  is_active: boolean;
  schedule_days: ScheduleDay[];
};

type LogDraft = {
  load: string;
  reps: string;
  rir: string;
  done: boolean;
};

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function WorkoutClient({ userId }: { userId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');
  const [editMode, setEditMode] = useState(false);

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [activeScheduleId, setActiveScheduleId] = useState<string>('');
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);

  const [logs, setLogs] = useState<Record<string, LogDraft>>({});
  const [customExName, setCustomExName] = useState('');
  const [customExMuscle, setCustomExMuscle] = useState('Chest');
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (restSecondsLeft === null || restSecondsLeft <= 0) return;
    const t = setTimeout(() => setRestSecondsLeft((s) => (s ? s - 1 : 0)), 1000);
    return () => clearTimeout(t);
  }, [restSecondsLeft]);

  async function loadAll() {
    setLoading(true);
    const [{ data: exData }, { data: schedData }] = await Promise.all([
      supabase.from('exercises').select('*').order('name'),
      supabase
        .from('workout_schedules')
        .select(
          `
          id, name, is_active,
          schedule_days (
            id, schedule_id, day_index, day_type, title, notes,
            routine_slots (
              id, schedule_day_id, exercise_id, sort_order, rest_seconds, cue_override,
              prescribed_sets (
                id, routine_slot_id, set_number, set_type, target_reps_min, target_reps_max, target_load, target_rir
              )
            )
          )
        `
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
    ]);

    setExercises((exData as Exercise[]) ?? []);

    if (!schedData || schedData.length === 0) {
      await createStarterSchedule(exData ?? []);
      return;
    }

    const normalized = (schedData as unknown as Schedule[]).map((s) => ({
      ...s,
      schedule_days: [...(s.schedule_days ?? [])]
        .sort((a, b) => a.day_index - b.day_index)
        .map((d) => ({
          ...d,
          routine_slots: [...(d.routine_slots ?? [])]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((r) => ({
              ...r,
              prescribed_sets: [...(r.prescribed_sets ?? [])].sort(
                (a, b) => a.set_number - b.set_number
              ),
            })),
        })),
    }));

    setSchedules(normalized);
    const active = normalized.find((s) => s.is_active) ?? normalized[0];
    setActiveScheduleId(active.id);
    setLoading(false);
  }

  async function createStarterSchedule(exList: Exercise[]) {
    const { data: sched } = await supabase
      .from('workout_schedules')
      .insert({ user_id: userId, name: '7-Day Custom Mesocycle', is_active: true })
      .select()
      .single();

    if (!sched) return;

    const dayConfigs = [
      { day_index: 0, day_type: 'workout', title: 'Day 1 — Push' },
      { day_index: 1, day_type: 'workout', title: 'Day 2 — Pull' },
      { day_index: 2, day_type: 'workout', title: 'Day 3 — Legs' },
      { day_index: 3, day_type: 'workout', title: 'Day 4 — Upper' },
      { day_index: 4, day_type: 'workout', title: 'Day 5 — Lower' },
      { day_index: 5, day_type: 'workout', title: 'Day 6 — Accessories' },
      { day_index: 6, day_type: 'rest', title: 'Rest & Recovery' },
    ];

    const { data: insertedDays } = await supabase
      .from('schedule_days')
      .insert(dayConfigs.map((d) => ({ ...d, schedule_id: sched.id, notes: '' })))
      .select();

    const firstDay = insertedDays?.find((d) => d.day_index === 0);
    const firstEx = exList[0];

    if (firstDay && firstEx) {
      const { data: slot } = await supabase
        .from('routine_slots')
        .insert({
          schedule_day_id: firstDay.id,
          exercise_id: firstEx.id,
          sort_order: 0,
          rest_seconds: 150,
        })
        .select()
        .single();

      if (slot) {
        await supabase.from('prescribed_sets').insert([
          { routine_slot_id: slot.id, set_number: 1, set_type: 'N', target_reps_min: 8, target_reps_max: 12, target_rir: 2 },
          { routine_slot_id: slot.id, set_number: 2, set_type: 'N', target_reps_min: 8, target_reps_max: 12, target_rir: 1 },
          { routine_slot_id: slot.id, set_number: 3, set_type: 'N', target_reps_min: 8, target_reps_max: 12, target_rir: 1 },
        ]);
      }
    }

    await loadAll();
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const activeSchedule = schedules.find((s) => s.id === activeScheduleId) ?? schedules[0];
  const currentDay = activeSchedule?.schedule_days.find((d) => d.day_index === selectedDayIndex);

  function exerciseById(id: string) {
    return exercises.find((e) => e.id === id);
  }

  async function updateDayType(dayType: 'workout' | 'rest' | 'deload') {
    if (!currentDay) return;
    await supabase.from('schedule_days').update({ day_type: dayType }).eq('id', currentDay.id);
    setStatusMsg(`Updated ${DAY_LABELS[currentDay.day_index]} to ${dayType}.`);
    await loadAll();
  }

  async function addSlot() {
    if (!currentDay || exercises.length === 0) return;
    const nextOrder = currentDay.routine_slots.length;
    const { data: slot } = await supabase
      .from('routine_slots')
      .insert({
        schedule_day_id: currentDay.id,
        exercise_id: exercises[0].id,
        sort_order: nextOrder,
        rest_seconds: 150,
      })
      .select()
      .single();

    if (slot) {
      await supabase.from('prescribed_sets').insert([
        { routine_slot_id: slot.id, set_number: 1, set_type: 'N', target_reps_min: 8, target_reps_max: 12, target_rir: 2 },
        { routine_slot_id: slot.id, set_number: 2, set_type: 'N', target_reps_min: 8, target_reps_max: 12, target_rir: 1 },
      ]);
    }
    await loadAll();
  }

  async function swapExercise(slotId: string, exerciseId: string) {
    await supabase.from('routine_slots').update({ exercise_id: exerciseId }).eq('id', slotId);
    await loadAll();
  }

  async function addSetToSlot(slot: RoutineSlot) {
    const nextNum = slot.prescribed_sets.length + 1;
    await supabase.from('prescribed_sets').insert({
      routine_slot_id: slot.id,
      set_number: nextNum,
      set_type: 'N',
      target_reps_min: 8,
      target_reps_max: 12,
      target_rir: 1,
    });
    await loadAll();
  }

  async function updatePrescribedSet(
    setId: string,
    patch: Partial<Pick<PrescribedSet, 'set_type' | 'target_reps_min' | 'target_reps_max' | 'target_load' | 'target_rir'>>
  ) {
    await supabase.from('prescribed_sets').update(patch).eq('id', setId);
    await loadAll();
  }

  async function createCustomExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!customExName.trim()) return;
    await supabase.from('exercises').insert({
      user_id: userId,
      name: customExName.trim(),
      muscle_group: customExMuscle,
      equipment: 'Custom',
      default_cue: 'Control eccentric, log RIR honestly.',
    });
    setCustomExName('');
    setStatusMsg('Added custom exercise.');
    await loadAll();
  }

  async function saveSession() {
    if (!currentDay) return;
    const completedEntries = Object.entries(logs).filter(([, v]) => v.done);
    if (completedEntries.length === 0) {
      setStatusMsg('Check at least one completed set before saving.');
      return;
    }

    const { data: session } = await supabase
      .from('workout_sessions')
      .insert({
        user_id: userId,
        schedule_day_id: currentDay.id,
        status: 'completed',
      })
      .select()
      .single();

    if (!session) return;

    const rows = completedEntries.map(([key, draft]) => {
      const [slotId, setNumStr] = key.split(':');
      const slot = currentDay.routine_slots.find((r) => r.id === slotId);
      return {
        session_id: session.id,
        exercise_id: slot?.exercise_id ?? exercises[0].id,
        set_number: Number(setNumStr),
        set_type: 'N',
        reps: Number(draft.reps || 0),
        load: Number(draft.load || 0),
        unit,
        rir: draft.rir === '' ? null : Number(draft.rir),
      };
    });

    await supabase.from('logged_sets').insert(rows);
    setStatusMsg(`Saved ${rows.length} sets for ${currentDay.title}.`);
  }

  if (loading) return <p className="text-neutral-400">Loading workout tracker...</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            value={activeScheduleId}
            onChange={(e) => setActiveScheduleId(e.target.value)}
            className="px-3 py-2 rounded bg-neutral-900 border border-neutral-700 text-sm"
          >
            {schedules.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => setEditMode((v) => !v)}
            className="px-3 py-2 rounded border border-neutral-700 text-sm"
          >
            {editMode ? 'Done Editing' : 'Edit Plan'}
          </button>
          <button
            onClick={() => setUnit((u) => (u === 'kg' ? 'lb' : 'kg'))}
            className="px-3 py-2 rounded border border-neutral-700 text-sm uppercase"
          >
            {unit}
          </button>
        </div>

        <div className="flex items-center gap-3">
          {restSecondsLeft !== null && restSecondsLeft > 0 && (
            <span className="px-3 py-1.5 rounded bg-neutral-800 text-sm font-mono">
              Rest: {restSecondsLeft}s
            </span>
          )}
          <button
            onClick={saveSession}
            className="px-4 py-2 rounded bg-white text-black font-medium text-sm"
          >
            Finish & Save Session
          </button>
        </div>
      </div>

      {statusMsg && <p className="text-sm text-emerald-400">{statusMsg}</p>}

      {/* 7-Day Schedule Strip */}
      <div className="grid grid-cols-7 gap-2">
        {activeSchedule?.schedule_days.map((day) => {
          const active = day.day_index === selectedDayIndex;
          return (
            <button
              key={day.id}
              onClick={() => setSelectedDayIndex(day.day_index)}
              className={`p-3 rounded-xl border text-left ${
                active ? 'border-white bg-neutral-900' : 'border-neutral-800'
              }`}
            >
              <div className="text-xs text-neutral-400">{DAY_LABELS[day.day_index]}</div>
              <div className="text-sm font-semibold truncate">{day.title}</div>
              <div className="text-[11px] uppercase text-neutral-400 mt-1">{day.day_type}</div>
            </button>
          );
        })}
      </div>

      {/* Day Type Controls */}
      {currentDay && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-neutral-400 mr-2">Day type:</span>
          {(['workout', 'rest', 'deload'] as const).map((t) => (
            <button
              key={t}
              onClick={() => updateDayType(t)}
              className={`px-3 py-1.5 rounded text-xs uppercase border ${
                currentDay.day_type === t ? 'border-white bg-neutral-800' : 'border-neutral-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {currentDay?.day_type === 'rest' ? (
        <div className="p-8 rounded-xl border border-neutral-800 text-center">
          <h2 className="text-xl font-semibold">Scheduled Rest Day</h2>
          <p className="text-sm text-neutral-400 mt-1">
            Switch to <strong>workout</strong> above anytime if you want to train today.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {currentDay?.routine_slots.map((slot) => {
            const ex = exerciseById(slot.exercise_id);
            return (
              <div key={slot.id} className="p-5 rounded-xl border border-neutral-800 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <select
                      value={slot.exercise_id}
                      onChange={(e) => swapExercise(slot.id, e.target.value)}
                      className="px-3 py-1.5 rounded bg-neutral-900 border border-neutral-700 font-semibold"
                    >
                      {exercises.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.muscle_group})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => setRestSecondsLeft(slot.rest_seconds)}
                      className="px-2.5 py-1 rounded border border-neutral-700 text-xs"
                    >
                      Timer {slot.rest_seconds}s
                    </button>
                  </div>
                  <button
                    onClick={() => addSetToSlot(slot)}
                    className="px-3 py-1 rounded border border-neutral-700 text-xs"
                  >
                    + Add Set
                  </button>
                </div>

                {ex?.default_cue && (
                  <p className="text-xs text-neutral-400">Cue: {slot.cue_override || ex.default_cue}</p>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-neutral-400 border-b border-neutral-800 text-left">
                        <th className="py-1.5">Set</th>
                        <th>Type</th>
                        <th>Target</th>
                        <th>Load ({unit})</th>
                        <th>Reps</th>
                        <th>RIR</th>
                        <th>Done</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slot.prescribed_sets.map((ps) => {
                        const key = `${slot.id}:${ps.set_number}`;
                        const draft = logs[key] ?? {
                          load: ps.target_load ? String(ps.target_load) : '',
                          reps: String(ps.target_reps_min),
                          rir: ps.target_rir !== null ? String(ps.target_rir) : '',
                          done: false,
                        };
                        return (
                          <tr key={ps.id} className="border-b border-neutral-900">
                            <td className="py-2">{ps.set_number}</td>
                            <td>
                              {editMode ? (
                                <select
                                  value={ps.set_type}
                                  onChange={(e) =>
                                    updatePrescribedSet(ps.id, {
                                      set_type: e.target.value as PrescribedSet['set_type'],
                                    })
                                  }
                                  className="bg-neutral-900 border border-neutral-700 rounded px-1.5 py-1"
                                >
                                  <option value="N">N</option>
                                  <option value="W">W</option>
                                  <option value="D">D</option>
                                  <option value="M">M</option>
                                </select>
                              ) : (
                                ps.set_type
                              )}
                            </td>
                            <td>
                              {ps.target_reps_min}–{ps.target_reps_max} @ {ps.target_rir ?? '-'} RIR
                            </td>
                            <td>
                              <input
                                type="number"
                                step="0.5"
                                value={draft.load}
                                onChange={(e) =>
                                  setLogs((prev) => ({
                                    ...prev,
                                    [key]: { ...draft, load: e.target.value },
                                  }))
                                }
                                className="w-20 bg-neutral-900 border border-neutral-700 rounded px-2 py-1"
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                value={draft.reps}
                                onChange={(e) =>
                                  setLogs((prev) => ({
                                    ...prev,
                                    [key]: { ...draft, reps: e.target.value },
                                  }))
                                }
                                className="w-16 bg-neutral-900 border border-neutral-700 rounded px-2 py-1"
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                step="0.5"
                                value={draft.rir}
                                onChange={(e) =>
                                  setLogs((prev) => ({
                                    ...prev,
                                    [key]: { ...draft, rir: e.target.value },
                                  }))
                                }
                                className="w-16 bg-neutral-900 border border-neutral-700 rounded px-2 py-1"
                              />
                            </td>
                            <td>
                              <input
                                type="checkbox"
                                checked={draft.done}
                                onChange={(e) =>
                                  setLogs((prev) => ({
                                    ...prev,
                                    [key]: { ...draft, done: e.target.checked },
                                  }))
                                }
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}

          <button
            onClick={addSlot}
            className="p-4 rounded-xl border border-dashed border-neutral-700 text-sm text-neutral-300 hover:border-neutral-500"
          >
            + Add Exercise Slot
          </button>
        </div>
      )}

      {/* Custom Exercise Creator */}
      <form
        onSubmit={createCustomExercise}
        className="p-5 rounded-xl border border-neutral-800 flex flex-wrap items-center gap-3"
      >
        <span className="text-sm font-medium">Add Custom Exercise:</span>
        <input
          value={customExName}
          onChange={(e) => setCustomExName(e.target.value)}
          placeholder="e.g., Seated Pendulum Calf Raise"
          className="px-3 py-1.5 rounded bg-neutral-900 border border-neutral-700 text-sm"
        />
        <select
          value={customExMuscle}
          onChange={(e) => setCustomExMuscle(e.target.value)}
          className="px-3 py-1.5 rounded bg-neutral-900 border border-neutral-700 text-sm"
        >
          {['Chest', 'Back', 'Quads', 'Hamstrings', 'Glutes', 'Shoulders', 'Biceps', 'Triceps', 'Calves', 'Abs'].map(
            (m) => (
              <option key={m} value={m}>
                {m}
              </option>
            )
          )}
        </select>
        <button className="px-3 py-1.5 rounded border border-neutral-700 text-sm">Save Exercise</button>
      </form>
    </div>
  );
}
