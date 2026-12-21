'use client';

import { useEffect, useState } from 'react';

type Exercise = { id: string; name: string; muscle_group: string; equipment: string; default_cue: string };
type PrescribedSet = {
  id: string; routine_slot_id: string; set_number: number; set_type: 'W' | 'N' | 'D' | 'M';
  target_reps_min: number; target_reps_max: number; target_load: number | null; target_rir: number | null;
};
type RoutineSlot = {
  id: string; schedule_day_id: string; exercise_id: string; sort_order: number;
  rest_seconds: number; cue_override: string | null; prescribed_sets: PrescribedSet[];
};
type ScheduleDay = {
  id: string; schedule_id: string; day_index: number; day_type: 'workout' | 'rest' | 'deload';
  title: string; notes: string; routine_slots: RoutineSlot[];
};
type Schedule = { id: string; name: string; is_active: boolean; schedule_days: ScheduleDay[] };
type LogDraft = { load: string; reps: string; partials?: string; rir: string; done: boolean };
type PrevSet = { load: number; reps: number; partials?: number; rir: number | null; unit: string };
const PREV_KEY = "mesotrack_prev_sets_v1";
const WEEKLY_VOLUME_TARGETS: Record<string, number> = {
  Chest: 14,
  Back: 16,
  Quads: 14,
  Hamstrings: 10,
  "Side Delts": 14,
  Biceps: 10,
  Triceps: 10,
  Calves: 12,
};
const SYNERGIST_CREDIT: Record<string, Array<[string, number]>> = {
  Chest: [["Triceps", 0.5]],
  Back: [["Biceps", 0.5]],
  Quads: [["Hamstrings", 0.25]],
  Shoulders: [["Triceps", 0.5], ["Side Delts", 0.5]],
};

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type ExerciseOption = { id: string; name: string; muscle_group: string };

function ExerciseCombobox({
  value,
  options,
  onSelect,
}: {
  value: string;
  options: ExerciseOption[];
  onSelect: (exerciseId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = options.find((o) => o.id === value);
  const currentLabel = current ? `${current.name} (${current.muscle_group})` : "";

  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) =>
        `${o.name} ${o.muscle_group}`.toLowerCase().includes(q)
      )
    : options;

  return (
    <div
      className="relative min-w-[240px]"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
          setQuery("");
        }
      }}
    >
      <div className="relative flex items-center">
        <input
          type="text"
          value={open ? query : currentLabel}
          placeholder={currentLabel || "Search exercise..."}
          onFocus={() => {
            setQuery("");
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              setQuery("");
              (e.currentTarget as HTMLInputElement).blur();
            } else if (e.key === "Enter" && open && filtered.length > 0) {
              e.preventDefault();
              onSelect(filtered[0].id);
              setOpen(false);
              setQuery("");
            }
          }}
          className="w-full pr-8 px-3 py-1.5 rounded bg-neutral-900 text-neutral-100 border border-neutral-700 text-sm font-semibold focus:outline-none focus:border-neutral-500"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle exercise list"
          onMouseDown={(e) => {
            e.preventDefault();
            if (open) {
              setOpen(false);
              setQuery("");
            } else {
              setQuery("");
              setOpen(true);
            }
          }}
          className="absolute right-2 text-neutral-400 hover:text-neutral-200 text-xs px-1"
        >
          v
        </button>
      </div>

      {open && (
        <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-950 shadow-xl">
          {filtered.length === 0 ? (
            <div className="px-3 py-2 text-xs text-neutral-400">No matching exercise</div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(item.id);
                  setOpen(false);
                  setQuery("");
                }}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-neutral-800 ${
                  item.id === value ? "bg-neutral-900 text-white font-medium" : "text-neutral-200"
                }`}
              >
                <span>{item.name}</span>
                <span className="ml-2 text-neutral-400">{item.muscle_group}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function WorkoutClient({ userId }: { userId: string }) {
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');
  const [unit, setUnit] = useState<'kg' | 'lb'>('kg');
  const [editMode, setEditMode] = useState(false);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [activeScheduleId, setActiveScheduleId] = useState('');
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [logs, setLogs] = useState<Record<string, LogDraft>>({});
  const [customExName, setCustomExName] = useState('');
  const [customExMuscle, setCustomExMuscle] = useState('Chest');
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);
  const [prevSets, setPrevSets] = useState<Record<string, PrevSet>>({});
  const AUTOREG_KEY = "mesotrack_autoreg_v1";
  type AutoRegEntry = { pump: number; soreness: number };
  const [autoReg, setAutoReg] = useState<Record<string, AutoRegEntry>>({});
  const OFFLINE_QUEUE_KEY = "mesotrack_offline_queue_v1";
  const [queuedCount, setQueuedCount] = useState(0);

  async function flushOfflineQueue() {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const queue: Array<Record<string, unknown>> = raw ? JSON.parse(raw) : [];
      if (!queue.length) {
        setQueuedCount(0);
        return;
      }
      const remaining: Array<Record<string, unknown>> = [];
      for (const payload of queue) {
        const res = await fetch("/api/workout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) remaining.push(payload);
      }
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
      setQueuedCount(remaining.length);
    } catch {}
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const queue = raw ? JSON.parse(raw) : [];
      setQueuedCount(Array.isArray(queue) ? queue.length : 0);
    } catch {}
    const onOnline = () => { void flushOfflineQueue(); };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(AUTOREG_KEY);
      if (raw) setAutoReg(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREV_KEY);
      if (raw) setPrevSets(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    if (restSecondsLeft === null || restSecondsLeft <= 0) return;
    const t = setTimeout(() => setRestSecondsLeft((s) => (s ? s - 1 : 0)), 1000);
    return () => clearTimeout(t);
    if (restSecondsLeft === 1) {
      try {
        if (navigator.vibrate) navigator.vibrate([180, 90, 180]);
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = 880;
          gain.gain.value = 0.08;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.22);
        }
      } catch {}
    }
  }, [restSecondsLeft]);

  async function api(payload: Record<string, unknown>) {
    const res = await fetch('/api/workout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      if (payload.action === "save_session" || !navigator.onLine) {
        try {
          const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
          const queue = raw ? JSON.parse(raw) : [];
          queue.push(payload);
          localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
          setQueuedCount(queue.length);
          setStatusMsg("Saved offline — will sync automatically when back online.");
          return;
        } catch {}
      }
      const err = await res.json().catch(() => ({}));
      setStatusMsg(err.error || `Request failed (${res.status})`);
    }
  }

  async function loadAll() {
    setLoading(true);
    const res = await fetch('/api/workout', { cache: 'no-store' });
    if (!res.ok) {
      setStatusMsg(`Failed to load workout data (${res.status}). Try signing in again.`);
      setLoading(false);
      return;
    }
    const data = await res.json();
    const exList: Exercise[] = data.exercises ?? [];
    setExercises(exList);

    const rawScheds: Schedule[] = data.schedules ?? [];
    if (rawScheds.length === 0) {
      await api({ action: 'create_starter', firstExerciseId: exList[0]?.id ?? null });
      const retry = await fetch('/api/workout', { cache: 'no-store' });
      const retryData = await retry.json();
      applySchedules(retryData.schedules ?? []);
      setLoading(false);
      return;
    }
    applySchedules(rawScheds);
    setLoading(false);
  }

  function applySchedules(rawScheds: Schedule[]) {
    const normalized = rawScheds.map((s) => ({
      ...s,
      schedule_days: [...(s.schedule_days ?? [])]
        .sort((a, b) => a.day_index - b.day_index)
        .map((d) => ({
          ...d,
          routine_slots: [...(d.routine_slots ?? [])]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((r) => ({
              ...r,
              prescribed_sets: [...(r.prescribed_sets ?? [])].sort((a, b) => a.set_number - b.set_number),
            })),
        })),
    }));
    setSchedules(normalized);
    const active = normalized.find((s) => s.is_active) ?? normalized[0];
    if (active) setActiveScheduleId((prev) => prev || active.id);
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const activeSchedule = schedules.find((s) => s.id === activeScheduleId) ?? schedules[0];
  const currentDay = activeSchedule?.schedule_days.find((d) => d.day_index === selectedDayIndex);
  const exerciseById = (id: string) => exercises.find((e) => e.id === id);

  async function updateDayType(dayType: 'workout' | 'rest' | 'deload') {
    if (!currentDay) return;
    await api({ action: 'day_type', dayId: currentDay.id, dayType });
    setStatusMsg(`Updated ${DAY_LABELS[currentDay.day_index]} to ${dayType}.`);
    await loadAll();
  }

  const DAY_SPLIT_OPTIONS = [
    "Push",
    "Pull",
    "Legs",
    "Upper",
    "Lower",
    "Accessories",
    "Full Body",
    "Chest & Back",
    "Chest & Tricep",
    "Back & Bicep",
    "Arms & Shoulders",
    "Rest & Recovery",
  ];

  async function updateDayLabel(dayId: string, split: string) {
    const day = activeSchedule?.schedule_days.find((d) => d.id === dayId);
    const prefix = day ? `Day ${day.day_index + 1} — ` : "";
    const nextLabel = split === "Rest & Recovery" ? split : `${prefix}${split}`;
    const nextType = split === "Rest & Recovery" ? "rest" : "workout";

    setSchedules((prev) =>
      prev.map((sch) => ({
        ...sch,
        schedule_days: sch.schedule_days.map((d) =>
          d.id === dayId ? { ...d, title: nextLabel, day_type: nextType } : d
        ),
      }))
    );

    try {
      await api({ action: "update_day_label", dayId, title: nextLabel, dayType: nextType });
      setStatusMsg(`Updated to ${nextLabel}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to update day split");
      await loadAll();
    }
  }

  async function updateExerciseName(slotId: string, exerciseId: string, nextName: string) {
    const trimmed = nextName.trim();
    if (!trimmed) return;
    setExercises((prev) =>
      prev.map((ex) => (ex.id === exerciseId ? { ...ex, name: trimmed } : ex))
    );
    try {
      await api({ action: "update_exercise_name", exerciseId, name: trimmed });
      setStatusMsg(`Renamed exercise to ${trimmed}`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to rename exercise");
      await loadAll();
    }
  }

  async function addSlot() {
    if (!currentDay || exercises.length === 0) return;
    await api({ action: 'add_slot', dayId: currentDay.id, exerciseId: exercises[0].id, sortOrder: currentDay.routine_slots.length });
    await loadAll();
  }

  async function swapExercise(slotId: string, exerciseId: string) {
    await api({ action: 'swap_exercise', slotId, exerciseId });
    await loadAll();
  }

  async function addSetToSlot(slot: RoutineSlot) {
    await api({ action: 'add_set', slotId: slot.id, setNumber: slot.prescribed_sets.length + 1 });
    await loadAll();
  }

  async function deleteSetFromSlot(slot: RoutineSlot, setNumber: number) {
    try {
      await api({ action: "delete_set", slotId: slot.id, setNumber });
      setStatusMsg(`Deleted set ${setNumber}`);
      await loadAll();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to delete set");
    }
  }

  async function updateSetType(setId: string, nextType: string) {
    try {
      await api({ action: "update_set", setId, patch: { set_type: nextType } });
      setStatusMsg(`Set type updated to ${nextType}`);
      await loadAll();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to update set type");
    }
  }

  async function updateSetTarget(
    setId: string,
    patch: { target_reps_min?: number; target_reps_max?: number; target_rir?: number }
  ) {
    try {
      await api({ action: "update_set", setId, patch });
      setStatusMsg("Target updated");
      await loadAll();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to update target");
    }
  }

  async function updatePrescribedSet(setId: string, patch: Partial<PrescribedSet>) {
    await api({ action: 'update_set', setId, patch });
    await loadAll();
  }

  async function createCustomExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!customExName.trim()) return;
    await api({ action: 'create_exercise', name: customExName.trim(), muscleGroup: customExMuscle });
    setCustomExName('');
    setStatusMsg('Added custom exercise.');
    await loadAll();
  }

  async function saveSession() {
    if (!currentDay) return;
    const entries = Object.entries(logs).filter(([, v]) => v.done);
    if (entries.length === 0) {
      setStatusMsg('Check at least one completed set before saving.');
      return;
    }
    const sets = entries.map(([key, draft]) => {
      const [slotId, setNumStr] = key.split(':');
      const slot = currentDay.routine_slots.find((r) => r.id === slotId);
      return {
        exercise_id: slot?.exercise_id ?? exercises[0]?.id,
        set_number: Number(setNumStr),
        set_type: slot?.prescribed_sets.find((x) => x.set_number === Number(setNumStr))?.set_type || 'N',
        reps: Number(draft.reps || 0),
        load: Number(draft.load || 0),
        unit,
        rir: draft.rir === '' ? null : Number(draft.rir),
        partials: Number(draft.partials || 0),
      };
    });
    await api({ action: 'save_session', dayId: currentDay.id, sets });
    const nextPrev = { ...prevSets };
    for (const row of sets) {
      nextPrev[`${row.exercise_id}:${row.set_number}`] = {
        load: row.load,
        reps: row.reps,
        rir: row.rir,
        partials: row.partials,
        unit: row.unit,
      };
    }
    setPrevSets(nextPrev);
    try { localStorage.setItem(PREV_KEY, JSON.stringify(nextPrev)); } catch {}
    setStatusMsg(`Saved ${sets.length} sets for ${currentDay.title}.`);
  }

  if (loading) return <p className="text-neutral-400">Loading workout tracker...</p>;

  const deloadSlotsCount = Object.entries(autoReg).filter(
    ([k, v]) => k.startsWith(`${currentDay?.id ?? ""}:`) && v.soreness >= 3
  ).length;

  const weeklyVolume = (() => {
    const totals: Record<string, number> = {};
    const activeSched = schedules.find((sc) => sc.id === activeScheduleId) ?? schedules[0];
    if (!activeSched) return totals;

    for (const day of activeSched.schedule_days) {
      if (day.day_type !== "workout") continue;
      for (const slot of day.routine_slots) {
        const ex = exerciseById(slot.exercise_id);
        const primary = ex?.muscle_group || "Other";
        const doneCount = slot.prescribed_sets.filter((ps) => {
          const draft = logs[`${slot.id}:${ps.set_number}`];
          return Boolean(draft?.done);
        }).length;

        if (doneCount > 0) {
          totals[primary] = (totals[primary] ?? 0) + doneCount;
          const synList = SYNERGIST_CREDIT[primary] ?? [];
          for (const [synMuscle, factor] of synList) {
            totals[synMuscle] = (totals[synMuscle] ?? 0) + doneCount * factor;
          }
        }
      }
    }
    return totals;
  })();

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 p-3">
        <div className="mb-2 flex items-center justify-between text-xs text-neutral-400">
          <span className="font-medium text-neutral-200">Weekly Direct + Fractional Volume</span>
          <span>{deloadSlotsCount > 0 ? `Deload signal: ${deloadSlotsCount} slot(s) at soreness 3` : "Checked sets in active mesocycle"}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.entries(WEEKLY_VOLUME_TARGETS).map(([muscle, target]) => {
            const val = Number((weeklyVolume[muscle] ?? 0).toFixed(1));
            const pct = Math.min(100, Math.round((val / target) * 100));
            return (
              <div key={muscle} className="min-w-[120px] flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-200 font-medium">{muscle}</span>
                  <span className="text-neutral-400">{val}/{target}</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                  <div className="h-full bg-emerald-400" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select value={activeScheduleId} onChange={(e) => setActiveScheduleId(e.target.value)} className="px-3 py-2 rounded bg-neutral-900 text-neutral-100 border border-neutral-700 text-sm">
            {schedules.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button onClick={() => setEditMode((v) => !v)} className="px-3 py-2 rounded border border-neutral-700 text-sm">
            {editMode ? 'Done Editing' : 'Edit Plan'}
          </button>
          <button onClick={() => setUnit((u) => (u === 'kg' ? 'lb' : 'kg'))} className="px-3 py-2 rounded border border-neutral-700 text-sm uppercase">
            {unit}
          </button>
        </div>
        <div className="flex items-center gap-3">
          {restSecondsLeft !== null && restSecondsLeft > 0 && (
            <span className="px-3 py-1.5 rounded bg-neutral-800 text-sm font-mono">Rest: {restSecondsLeft}s</span>
          )}
          <button onClick={saveSession} className="px-4 py-2 rounded bg-white text-black font-medium text-sm">
            Finish & Save Session
          </button>
        </div>
      </div>

      {statusMsg && <p className="text-sm text-emerald-400">{statusMsg}</p>}

      <div className="grid grid-cols-7 gap-2">
        {activeSchedule?.schedule_days.map((day) => (
          <button
            key={day.id}
            onClick={() => setSelectedDayIndex(day.day_index)}
            className={`p-3 rounded-xl border text-left ${day.day_index === selectedDayIndex ? 'border-white bg-neutral-800 text-white' : 'border-neutral-800 bg-neutral-950/60 text-neutral-200'}`}
          >
            <div className="text-xs text-neutral-400">{DAY_LABELS[day.day_index]}</div>
            <div className="text-sm font-semibold truncate"><select
                aria-label="Select workout split for this day"
                value={DAY_SPLIT_OPTIONS.find((opt) => (day.title ?? "").includes(opt)) ?? "Push"}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  e.stopPropagation();
                  void updateDayLabel(day.id, e.target.value);
                }}
                className="mt-1 w-full bg-neutral-900 text-neutral-100 text-xs font-semibold border border-neutral-600 hover:border-neutral-400 focus:border-white rounded px-1.5 py-1 cursor-pointer"
              >
                {DAY_SPLIT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} className="bg-neutral-900 text-neutral-100">
                    {opt}
                  </option>
                ))}
              </select></div>
            <div className="text-[11px] uppercase text-neutral-400 mt-1">{day.day_type}</div>
          </button>
        ))}
      </div>

      {currentDay && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-neutral-400 mr-2">Day type:</span>
          {(['workout', 'rest', 'deload'] as const).map((t) => (
            <button
              key={t}
              onClick={() => updateDayType(t)}
              className={`px-3 py-1.5 rounded text-xs uppercase border ${currentDay.day_type === t ? 'border-white bg-neutral-800' : 'border-neutral-800 bg-neutral-950/60 text-neutral-200'}`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {currentDay?.day_type === 'rest' ? (
        <div className="p-8 rounded-xl border border-neutral-800 bg-neutral-950/60 text-neutral-200 text-center">
          <h2 className="text-xl font-semibold">Scheduled Rest Day</h2>
          <p className="text-sm text-neutral-400 mt-1">Switch to <strong>workout</strong> above anytime if you want to train today.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {currentDay?.routine_slots.map((slot) => {
            const ex = exerciseById(slot.exercise_id);
            return (
              <div key={slot.id} className="p-5 rounded-xl border border-neutral-800 bg-neutral-950/60 text-neutral-200 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Exercise name"
                    defaultValue={exercises.find((e) => e.id === slot.exercise_id)?.name ?? ""}
                    key={`ex-free-${slot.id}-${slot.exercise_id}-${exercises.find((e) => e.id === slot.exercise_id)?.name ?? ""}`}
                    placeholder="Type exercise name..."
                    onBlur={(e) => {
                      const val = e.target.value.trim();
                      const cur = exercises.find((ex) => ex.id === slot.exercise_id)?.name ?? "";
                      if (val && slot.exercise_id && val !== cur) {
                        void updateExerciseName(slot.id, slot.exercise_id, val);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                    }}
                    className="bg-neutral-900 text-neutral-100 border border-neutral-700 hover:border-neutral-500 focus:border-white rounded-lg px-3 py-1.5 text-sm font-semibold outline-none w-full max-w-xs"
                  />
                    <button onClick={() => setRestSecondsLeft(slot.rest_seconds)} className="px-2.5 py-1 rounded border border-neutral-700 text-xs">
                      Timer {slot.rest_seconds}s
                    </button>
                  </div>
                  <button onClick={() => addSetToSlot(slot)} className="px-3 py-1 rounded border border-neutral-700 text-xs">+ Add Set</button>
                </div>
                {ex?.default_cue && <p className="text-xs text-neutral-400">Cue: {slot.cue_override || ex.default_cue}</p>}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-neutral-400 border-b border-neutral-800 bg-neutral-950/60 text-neutral-200 text-left">
                        <th className="py-1.5">Set</th><th>Type</th><th>Target</th><th>Load ({unit})</th><th>Reps</th><th>RIR</th><th>Partials</th><th>Done</th>
                        <th className="py-1.5">Del</th>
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
                            <td><select
  aria-label="Set type"
  value={ps.set_type || "N"}
  onChange={(e) => { void updateSetType(ps.id, e.target.value); }}
  className="bg-neutral-900 text-neutral-100 border border-neutral-700 rounded px-2 py-1 text-xs"
>
  <option value="N">Normal Set</option>
  <option value="WK">Working Set</option>
  <option value="W">Warm-up Set</option>
  <option value="D">Drop Set</option>
  <option value="M">Myo-rep Set</option>
  <option value="P">Partial Set</option>
</select></td>
                            <td>
                          <div>{ps.target_reps_min}–{ps.target_reps_max} @ {ps.target_rir ?? '-'} RIR</div>
                          {(() => {
                            const prev = prevSets[`${slot.exercise_id}:${ps.set_number}`];
                            if (!prev) return null;
                            const step = unit === 'kg' ? 2.5 : 5;
                            const bump = prev.reps >= ps.target_reps_max;
                            const nextLoad = bump ? prev.load + step : prev.load;
                            const nextReps = bump ? ps.target_reps_min : prev.reps + 1;
                            return (
                              <div className="mt-0.5 flex flex-wrap gap-x-2 text-[11px]">
                                <span className="text-neutral-400">Prev: {prev.load}{prev.unit}×{prev.reps}{prev.rir !== null ? ` @ ${prev.rir}` : ''}</span>
                                <span className="text-emerald-400 font-medium">Next: {nextLoad}{unit}×{nextReps}</span>
                              </div>
                            );
                          })()}
                        </td>
                            <td><input type="number" inputMode="decimal" step="0.5" value={draft.load} onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, load: e.target.value } }))} className="w-20 bg-neutral-900 text-neutral-100 border border-neutral-700 rounded px-2 py-1" /></td>
                            <td><input type="number" inputMode="numeric" value={draft.reps} onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, reps: e.target.value } }))} className="w-16 bg-neutral-900 text-neutral-100 border border-neutral-700 rounded px-2 py-1" /></td>
                            <td><input type="number" inputMode="decimal" step="0.5" value={draft.rir} onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, rir: e.target.value } }))} className="w-16 bg-neutral-900 text-neutral-100 border border-neutral-700 rounded px-2 py-1" /></td>
                            <td><input type="number" inputMode="numeric" placeholder="0p" value={draft.partials ?? ""} onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, partials: e.target.value } }))} className="w-16 bg-neutral-900 text-neutral-100 border border-neutral-700 rounded px-2 py-1" /></td>
                          <td><input type="checkbox" checked={draft.done} onChange={(e) => {
                              const checked = e.target.checked;
                              setLogs((p) => ({ ...p, [key]: { ...draft, done: checked } }));
                              if (checked) setRestSecondsLeft(slot.rest_seconds || 150);
                            }} /></td>
                          <td><button type="button" onClick={() => void deleteSetFromSlot(slot, ps.set_number)} title="Delete set" className="px-2 py-0.5 rounded border border-neutral-700 text-neutral-300 hover:border-red-500/70 hover:text-red-300 text-xs">×</button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
          <button onClick={addSlot} className="p-4 rounded-xl border border-dashed border-neutral-700 text-sm text-neutral-300 hover:border-neutral-500">
            + Add Exercise Slot
          </button>
        </div>
      )}

      <form onSubmit={createCustomExercise} className="p-5 rounded-xl border border-neutral-800 bg-neutral-950/60 text-neutral-200 flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">Add Custom Exercise:</span>
        <input value={customExName} onChange={(e) => setCustomExName(e.target.value)} placeholder="e.g., Seated Pendulum Calf Raise" className="px-3 py-1.5 rounded bg-neutral-900 text-neutral-100 border border-neutral-700 text-sm" />
        <select value={customExMuscle} onChange={(e) => setCustomExMuscle(e.target.value)} className="px-3 py-1.5 rounded bg-neutral-900 text-neutral-100 border border-neutral-700 text-sm">
          {['Chest', 'Back', 'Quads', 'Hamstrings', 'Glutes', 'Shoulders', 'Biceps', 'Triceps', 'Calves', 'Abs'].map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <button className="px-3 py-1.5 rounded border border-neutral-700 text-sm">Save Exercise</button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-800 bg-neutral-950/70 px-4 py-3 text-xs text-neutral-300">
        {(() => {
          let doneSets = 0;
          let tonnage = 0;
          let peakE1rm = 0;
          for (const slot of currentDay?.routine_slots ?? []) {
            for (const ps of slot.prescribed_sets) {
              const d = logs[`${slot.id}:${ps.set_number}`];
              if (!d?.done) continue;
              const load = Number(d.load || 0);
              const reps = Number(d.reps || 0);
              doneSets += 1;
              tonnage += load * reps;
              const e1rm = reps > 0 ? load * (1 + reps / 30) : load;
              if (e1rm > peakE1rm) peakE1rm = e1rm;
            }
          }
          return (
            <>
              <span>Checked Sets: <strong className="text-white">{doneSets}</strong></span>
              <span>Session Tonnage: <strong className="text-white">{Math.round(tonnage)} {unit}</strong></span>
              <span>Peak e1RM: <strong className="text-emerald-400">{peakE1rm.toFixed(1)} {unit}</strong></span>
            </>
          );
        })()}
        {queuedCount > 0 && (
          <button
            type="button"
            onClick={() => { void flushOfflineQueue(); }}
            className="rounded border border-amber-600/70 bg-amber-950/50 px-2.5 py-1 text-amber-300"
          >
            Sync {queuedCount} queued
          </button>
        )}
      </div>
    </div>
  );
}
