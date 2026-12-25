'use client';

import Link from "next/link";
import { DropSetSubRows } from "@/components/DropSetSubRows";
import { WeekSelector, useWeekState } from "@/components/WeekSelector";
import { MyoRepSubRows } from "@/components/MyoRepSubRows";
import { TargetRangeControl } from "@/components/TargetRangeControl";
import { RestTimerControl } from "@/components/RestTimerControl";
import { useEffect, useState } from 'react';

type Exercise = { id: string; name: string; muscle_group: string; equipment: string; default_cue: string };
type PrescribedSet = {
  id: string; routine_slot_id: string; set_number: number; set_type: 'W' | 'WK' | 'N' | 'D' | 'M' | 'P';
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

const SET_BADGE: Record<string, string> = {
  N: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
  WK: "border-lime-400/45 bg-lime-500/15 text-lime-300",
  W: "border-amber-400/40 bg-amber-500/15 text-amber-300",
  D: "border-orange-400/45 bg-orange-500/15 text-orange-300",
  M: "border-cyan-400/45 bg-cyan-500/15 text-cyan-300",
  P: "border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-300",
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

      <div className="mx-auto mt-6 grid max-w-5xl grid-cols-1 gap-5 lg:grid-cols-2 px-4"><PlateBarLoaderVisualizer /><MuscleMapHeatOverlay /></div>
    </div>
  );
}

import { syncSessionProofToCloud } from "@/lib/mesotrackSync";
import { MuscleMapHeatOverlay, PlateBarLoaderVisualizer } from "@/components/MesoCraftModules";

export default function WorkoutClient({ userId }: { userId: string }) {
  const SET_TYPE_DRAFT_KEY = "mesotrack_set_types_draft_v1";
  const normalizeSetType = (raw: string) => {
    const v = String(raw || "").toLowerCase();
    if (v === "wk" || v === "working" || v === "working set") return "working";
    if (v === "warmup" || v === "warm-up" || v === "warm-up set") return "warmup";
    if (v === "drop" || v === "drop set") return "drop";
    if (v === "myo" || v === "myo-rep" || v === "myo-rep set") return "myo";
    if (v === "partial" || v === "partial set") return "partial";
    return "normal";
  };

  const [proofModal, setProofModal] = useState<{ dayLabel: string; totalSets: number; totalVolumeKg: number; savedAt: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState('');
  const { weeks, activeWeek, setActiveWeek, addNextWeek, deleteWeek } = useWeekState("mesotrack_workout");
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
      "Back & Tricep",
    "Arms & Shoulders",
    "Rest & Recovery",
    "Deload",
  ];

  async function updateDayLabel(dayId: string, split: string) {
    const day = activeSchedule?.schedule_days.find((d) => d.id === dayId);
    const prefix = day ? `Day ${day.day_index + 1} — ` : "";
    const nextLabel = split === "Rest & Recovery" ? split : `${prefix}${split}`;
    const nextType = split === "Rest & Recovery" ? "rest" : split === "Deload" ? "deload" : "workout";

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
        set_type: slot?.prescribed_sets.find((x) => x.set_number === Number(setNumStr))?.set_type === 'N' ? 'WK' : (slot?.prescribed_sets.find((x) => x.set_number === Number(setNumStr))?.set_type || 'WK'),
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


  return (
    <div className="flex flex-col gap-6">
      <WeekSelector weeks={weeks} activeWeek={activeWeek} onSelectWeek={setActiveWeek} onAddWeek={addNextWeek} label="Week" onDeleteWeek={deleteWeek} />
      <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 p-3">
        
        <div className="flex flex-wrap gap-2">
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
  type="button"
  onClick={() => { void saveSession(); }}
  className="group relative inline-flex w-full sm:w-auto items-center justify-center gap-2.5 overflow-hidden rounded-xl border border-emerald-300/45 bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 px-6 py-3.5 text-sm font-bold tracking-wide text-[#05110B] shadow-[0_0_28px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all duration-150 hover:brightness-110 hover:shadow-[0_0_36px_rgba(16,185,129,0.45),inset_0_1px_0_rgba(255,255,255,0.6)] active:scale-[0.98] cursor-pointer"
>
  <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
  <span className="relative">Finish &amp; Save Session</span>
  <span className="relative text-base leading-none transition-transform duration-150 group-hover:translate-x-0.5">⚡</span>
</button>
        
        <Link href={`/app/diet?week=${activeWeek}`} className="group flex items-center justify-between gap-3 rounded-xl border border-emerald-400/25 bg-gradient-to-r from-[#0d1f1a] via-[#0b1714] to-[#0c141c] px-4 py-2.5 shadow-[0_10px_30px_-12px_rgba(16,185,129,0.28)] transition-all duration-150 hover:border-emerald-300/50 hover:brightness-110 active:scale-[0.99]"><div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-500/15 text-emerald-300">🥗</span><div className="leading-tight"><div className="text-sm font-semibold text-white">Diet &amp; Macros</div><div className="text-[11px] tracking-tight whitespace-nowrap text-emerald-200/75">Week {activeWeek} · 175g protein</div></div></div><span className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-xs font-medium text-emerald-200 transition-transform duration-150 group-hover:translate-x-0.5">Open →</span></Link>
      </div>
      </div>

      {statusMsg && <p className="text-sm text-emerald-400">{statusMsg}</p>}

      {/* Mobile-first day selector + editable split (< 640px) */}
      <div className="flex flex-col gap-2 rounded-xl border border-neutral-800 bg-neutral-950/80 p-2.5 sm:hidden">
        <div className="flex items-center gap-2">
          <label htmlFor="mobile-day-select" className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 shrink-0">
            Day
          </label>
          <select
            id="mobile-day-select"
            value={selectedDayIndex}
            onChange={(e) => setSelectedDayIndex(Number(e.target.value))}
            className="min-w-0 flex-1 rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs font-semibold text-neutral-100 outline-none focus:border-emerald-400"
          >
            {activeSchedule?.schedule_days.map((day) => (
              <option key={day.id} value={day.day_index}>
                {DAY_LABELS[day.day_index]} — {DAY_SPLIT_OPTIONS.find((opt) => (day.title ?? "").includes(opt)) ?? "Push"} ({String(day.day_type ?? "").toUpperCase()})
              </option>
            ))}
          </select>
        </div>
        {currentDay && (
          <div className="flex items-center gap-2">
            <label htmlFor="mobile-split-select" className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 shrink-0">
              Split
            </label>
            <select
              id="mobile-split-select"
              aria-label="Change workout split for selected day"
              value={DAY_SPLIT_OPTIONS.find((opt) => (currentDay.title ?? "").includes(opt)) ?? "Push"}
              onChange={(e) => { void updateDayLabel(currentDay.id, e.target.value); }}
              className="min-w-0 flex-1 rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 outline-none focus:border-emerald-400"
            >
              {DAY_SPLIT_OPTIONS.map((opt) => (
                <option key={opt} value={opt} className="bg-neutral-900 text-neutral-100">
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="hidden sm:grid sm:grid-cols-7 gap-1 sm:gap-2">
        {activeSchedule?.schedule_days.map((day) => (
          <button
            key={day.id}
            onClick={() => setSelectedDayIndex(day.day_index)}
            className={`p-3 rounded-xl border text-left transition-all ${day.day_index === selectedDayIndex ? "border-emerald-400/60 bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[0_0_0_1px_rgba(16,185,129,0.2)]" : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"}`}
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
            <div className="text-[11px] tracking-tight whitespace-nowrap uppercase text-neutral-400 mt-1">{day.day_type}</div>
          </button>
        ))}
      </div>

      {currentDay && (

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
              <RestTimerControl defaultSeconds={slot.rest_seconds || 150} slotLabel={(slot as { exercise_name?: string; name?: string }).exercise_name || (slot as { name?: string }).name || "Exercise"} />
                  </div>
                  <button onClick={() => addSetToSlot(slot)} className="px-3 py-1 rounded border border-neutral-700 text-xs">+ Add Set</button>
                </div>
                {ex?.default_cue && <p className="text-xs text-neutral-400">Cue: {slot.cue_override || ex.default_cue}</p>}
                {/* Mobile set cards (< 640px): zero vertical target towers, zero horizontal crush */}
                <div className="flex flex-col gap-2.5 sm:hidden">
                  {slot.prescribed_sets.map((ps) => {
                    const key = `${slot.id}:${ps.set_number}`;
                    const draft = logs[key] ?? {
                      load: ps.target_load ? String(ps.target_load) : '',
                      reps: String(ps.target_reps_min),
                      rir: ps.target_rir !== null ? String(ps.target_rir) : '',
                      done: false,
                    };
                    const t = String((ps as { set_type?: string }).set_type || "").toUpperCase().replace(/\s+/g, "_");
                    const rirLabel = ps.target_rir !== null && ps.target_rir !== undefined ? ` @ ${ps.target_rir} RIR` : "";
                    return (
                      <div key={`m-${ps.id}`} className="rounded-xl border border-white/10 bg-neutral-950/90 p-3 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold text-neutral-400 tabular-nums-ui shrink-0">#{ps.set_number}</span>
                            <select
                              aria-label="Set type"
                              value={ps.set_type === "N" ? "WK" : (ps.set_type || "WK")}
                              onChange={(e) => { void updateSetType(ps.id, e.target.value); }}
                              className={`rounded-md border px-2 py-1 text-xs font-medium outline-none ${SET_BADGE[ps.set_type === "N" ? "WK" : (ps.set_type || "WK")] ?? SET_BADGE.WK}`}
                            >
                                                          <option value="WK">Working Set</option>
                              <option value="W">Warm-up Set</option>
                              <option value="D">Drop Set</option>
                              <option value="M">Myo-rep Set</option>
                              <option value="P">Partial Set</option>
                            </select>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-neutral-300 whitespace-nowrap tabular-nums-ui">
                              {ps.target_reps_min}–{ps.target_reps_max}{rirLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() => void deleteSetFromSlot(slot, ps.set_number)}
                              title="Delete set"
                              className="px-2 py-0.5 rounded border border-neutral-700 text-neutral-300 hover:border-red-500/70 hover:text-red-300 text-xs"
                            >
                              ×
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                          <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-neutral-400">
                            <span>{unit}</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              value={draft.load}
                              onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, load: e.target.value } }))}
                              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1.5 text-sm text-[var(--text-primary)] tabular-nums-ui outline-none focus:border-emerald-400/60"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-neutral-400">
                            <span>Reps</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              value={draft.reps}
                              onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, reps: e.target.value } }))}
                              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1.5 text-sm text-[var(--text-primary)] tabular-nums-ui outline-none focus:border-emerald-400/60"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-[10px] uppercase tracking-wider text-neutral-400">
                            <span>RIR</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="0.5"
                              value={draft.rir}
                              onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, rir: e.target.value } }))}
                              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1.5 text-sm text-[var(--text-primary)] tabular-nums-ui outline-none focus:border-emerald-400/60"
                            />
                          </label>
                          <label className="flex flex-col items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-neutral-400">
                            <span>Done</span>
                            <input
                              type="checkbox"
                              checked={draft.done}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setLogs((p) => ({ ...p, [key]: { ...draft, done: checked } }));
                                if (checked) setRestSecondsLeft(slot.rest_seconds || 150);
                              }}
                              className="h-5 w-5 accent-emerald-400"
                            />
                          </label>
                        </div>

                        {(t === "D" || t === "DROP" || t === "DROP_SET") && (
                          <div className="overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-2">
                            <table className="w-full text-xs">
                              <tbody>
                                <DropSetSubRows setKey={`m-${ps.id ?? ps.set_number ?? "set"}`} parentLoad={String(draft.load ?? "")} unit={unit} colSpan={4} />
                              </tbody>
                            </table>
                          </div>
                        )}
                        {t === "M" && (
                          <div className="overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-2">
                            <table className="w-full text-xs">
                              <tbody>
                                <MyoRepSubRows setKey={`m-${ps.id ?? ps.set_number ?? "set"}`} parentLoad={String(draft.load ?? "")} parentReps={String(draft.reps ?? "")} unit={unit} colSpan={4} />
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop table (sm+): untouched */}
                <div className="hidden sm:block overflow-x-auto [&_th]:whitespace-nowrap [&_td]:align-middle">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-subtle)] bg-[var(--bg-input)]/70 text-left">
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
                          <>
                <tr key={ps.id} className="border-b border-white/[0.06] transition-colors hover:bg-white/[0.02]">
                            <td className="py-2.5 pr-3 text-xs font-medium text-[#9AA4B2] tabular-nums-ui">{ps.set_number}</td>
                            <td className="py-2.5 pr-3"><select
  aria-label="Set type"
  value={ps.set_type === "N" ? "WK" : (ps.set_type || "WK")}
  onChange={(e) => { void updateSetType(ps.id, e.target.value); }}
  className={`rounded-md border px-2 py-1.5 text-xs font-medium outline-none transition ${SET_BADGE[ps.set_type === "N" ? "WK" : (ps.set_type || "WK")] ?? SET_BADGE.WK}`}
>
  <option value="WK">Working Set</option>
  <option value="W">Warm-up Set</option>
  <option value="D">Drop Set</option>
  <option value="M">Myo-rep Set</option>
  <option value="P">Partial Set</option>
</select></td>
                            <td>
              <TargetRangeControl targetKey={`${(slot as { id?: string|number; slot_index?: number }).id??(slot as { id?: string|number; slot_index?: number }).slot_index??0}-${(ps as { id?: string|number; set_number?: number; target_reps_min?: number|null; target_reps_max?: number|null; target_rir?: number|null }).set_number??(ps as { id?: string|number; set_number?: number; target_reps_min?: number|null; target_reps_max?: number|null; target_rir?: number|null }).id??630}`} defaultMin={(ps as { id?: string|number; set_number?: number; target_reps_min?: number|null; target_reps_max?: number|null; target_rir?: number|null }).target_reps_min??8} defaultMax={(ps as { id?: string|number; set_number?: number; target_reps_min?: number|null; target_reps_max?: number|null; target_rir?: number|null }).target_reps_max??12} defaultRir={(ps as { id?: string|number; set_number?: number; target_reps_min?: number|null; target_reps_max?: number|null; target_rir?: number|null }).target_rir??1} onSaveTarget={({ minReps, maxReps, rir }) => void updateSetTarget(ps.id, { target_reps_min: minReps, target_reps_max: maxReps, target_rir: rir })} />
                          {(() => {
                            const prev = prevSets[`${slot.exercise_id}:${ps.set_number}`];
                            if (!prev) return null;
                            const step = unit === 'kg' ? 2.5 : 5;
                            const bump = prev.reps >= ps.target_reps_max;
                            const nextLoad = bump ? prev.load + step : prev.load;
                            const nextReps = bump ? ps.target_reps_min : prev.reps + 1;
                            return (
                              <div className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] tracking-tight whitespace-nowrap">
                                <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[11px] tracking-tight whitespace-nowrap text-[var(--text-secondary)] tabular-nums-ui">Prev: {prev.load}{prev.unit}×{prev.reps}{prev.rir !== null ? ` @ ${prev.rir}` : ""}</span>
                                <button
                      type="button"
                      title="Tap to fill target load & reps"
                      onClick={() => setLogs((p) => ({
                        ...p,
                        [key]: { ...draft, load: String(nextLoad), reps: String(nextReps) },
                      }))}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 active:scale-95 tabular-nums-ui cursor-pointer"
                    >
                      <span>↗ Next: {nextLoad}{unit}×{nextReps}</span>
                    </button>
                              </div>
                            );
                          })()}
                        </td>
                            <td><input type="number" inputMode="decimal" step="0.5" value={draft.load} onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, load: e.target.value } }))} className="w-20 bg-[var(--bg-input)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md px-2.5 py-1.5 tabular-nums-ui focus:outline-none focus:border-emerald-400/60 transition-colors" /></td>
                            <td><input type="number" inputMode="numeric" value={draft.reps} onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, reps: e.target.value } }))} className="w-16 bg-[var(--bg-input)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md px-2.5 py-1.5 tabular-nums-ui focus:outline-none focus:border-emerald-400/60 transition-colors" /></td>
                            <td><input type="number" inputMode="decimal" step="0.5" value={draft.rir} onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, rir: e.target.value } }))} className="w-16 bg-[var(--bg-input)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md px-2.5 py-1.5 tabular-nums-ui focus:outline-none focus:border-emerald-400/60 transition-colors" /></td>
                            <td><input type="number" inputMode="numeric" placeholder="0p" value={draft.partials ?? ""} onChange={(e) => setLogs((p) => ({ ...p, [key]: { ...draft, partials: e.target.value } }))} className="w-16 bg-[var(--bg-input)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-md px-2.5 py-1.5 tabular-nums-ui focus:outline-none focus:border-emerald-400/60 transition-colors" /></td>
                          <td><input type="checkbox" checked={draft.done} onChange={(e) => {
                              const checked = e.target.checked;
                              setLogs((p) => ({ ...p, [key]: { ...draft, done: checked } }));
                              if (checked) setRestSecondsLeft(slot.rest_seconds || 150);
                            }} /></td>
                          <td><button type="button" onClick={() => void deleteSetFromSlot(slot, ps.set_number)} title="Delete set" className="px-2 py-0.5 rounded border border-neutral-700 text-neutral-300 hover:border-red-500/70 hover:text-red-300 text-xs">×</button></td>
                          </tr>
                {(() => {
                  const t = String((ps as { set_type?: string }).set_type || "").toUpperCase().replace(/\s+/g, "_");
                  return t === "D" || t === "DROP" || t === "DROP_SET" ? (
                    <DropSetSubRows setKey={String(ps.id ?? ps.set_number ?? "set")} parentLoad={String(draft.load ?? "")} unit={unit} colSpan={8} />
                  ) : t === "M" ? (
                    <MyoRepSubRows setKey={String(ps.id ?? ps.set_number ?? "set")} parentLoad={String(draft.load ?? "")} parentReps={String(draft.reps ?? "")} unit={unit} colSpan={8} />
                  ) : null;
                })()}
              </>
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
    </div>
    );
}

