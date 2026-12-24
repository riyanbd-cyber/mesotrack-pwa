"use client";
import { useMemo, useState } from "react";

type MuscleKey = "chest" | "delts" | "back" | "arms" | "quads" | "hamstrings" | "calves" | "abs";
type ExerciseRow = {
  id: string;
  exerciseName: string;
  muscle: MuscleKey;
  targetSets: number;
  targetReps: string;
  targetRir: number;
  coachNote: string;
  completedSets: number;
  actualWeight: string;
  actualReps: string;
  actualRir: number;
};
type DayPlan = { id: string; dayLabel: string; exercises: ExerciseRow[]; };

const MUSCLE_LABELS: Record<MuscleKey, string> = {
  chest: "Chest",
  delts: "Side / Front Delts",
  back: "Upper Back & Lats",
  arms: "Biceps & Triceps",
  quads: "Quads",
  hamstrings: "Hamstrings",
  calves: "Calves",
  abs: "Core / Abs",
};

const INITIAL_DAYS: DayPlan[] = [
  {
    id: "day-1",
    dayLabel: "Day 1 - Chest & Triceps",
    exercises: [
      { id: "ex-1", exerciseName: "Incline DB Press", muscle: "chest", targetSets: 3, targetReps: "8-10", targetRir: 2, coachNote: "2s pause on chest, 30 deg bench", completedSets: 3, actualWeight: "30", actualReps: "9", actualRir: 2 },
      { id: "ex-2", exerciseName: "Cable Overhead Tricep Extension", muscle: "arms", targetSets: 3, targetReps: "10-12", targetRir: 1, coachNote: "Full stretch behind head", completedSets: 4, actualWeight: "25", actualReps: "11", actualRir: 1 },
    ],
  },
  {
    id: "day-2",
    dayLabel: "Day 2 - Upper Back & Hamstrings",
    exercises: [
      { id: "ex-3", exerciseName: "Wide-Grip Cable Pulldown", muscle: "back", targetSets: 4, targetReps: "8-10", targetRir: 2, coachNote: "Drive elbows down, control eccentric", completedSets: 2, actualWeight: "65", actualReps: "9", actualRir: 2 },
    ],
  },
];

export default function CoachWorkspacePage() {
  const [role, setRole] = useState<"coach" | "client">("coach");
  const [days, setDays] = useState<DayPlan[]>(INITIAL_DAYS);

  const muscleCompliance = useMemo(() => {
    const totals: Record<string, { prescribed: number; actual: number }> = {};
    days.forEach((d) =>
      d.exercises.forEach((ex) => {
        if (!totals[ex.muscle]) totals[ex.muscle] = { prescribed: 0, actual: 0 };
        totals[ex.muscle].prescribed += ex.targetSets;
        totals[ex.muscle].actual += ex.completedSets;
      })
    );
    return Object.entries(totals).map(([muscle, val]) => ({
      muscle: muscle as MuscleKey,
      ...val,
      status: val.actual > val.prescribed ? "overdone" : val.actual === val.prescribed ? "hit" : "missed",
    }));
  }, [days]);

  const updateExercise = (dayId: string, exId: string, patch: Partial<ExerciseRow>) => {
    setDays((prev) =>
      prev.map((d) =>
        d.id !== dayId ? d : { ...d, exercises: d.exercises.map((ex) => (ex.id === exId ? { ...ex, ...patch } : ex)) }
      )
    );
  };

  return (
    <main className="min-h-screen bg-[#0a0d0e] text-zinc-100 px-4 py-8 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">Coach Workspace - Week 1</p>
          <h1 className="text-2xl font-bold mt-1">Prescription vs. Client Log</h1>
        </div>
        <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-xs">
          <button onClick={() => setRole("coach")} className={role === "coach" ? "px-3 py-1.5 rounded-md font-medium bg-emerald-500 text-black" : "px-3 py-1.5 rounded-md font-medium text-zinc-400"}>Coach Mode</button>
          <button onClick={() => setRole("client")} className={role === "client" ? "px-3 py-1.5 rounded-md font-medium bg-emerald-500 text-black" : "px-3 py-1.5 rounded-md font-medium text-zinc-400"}>Client Mode</button>
        </div>
      </div>
      <section className="mb-6 rounded-2xl border border-zinc-800 bg-[#111618] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold">Weekly Muscle Compliance</h2>
          <div className="flex items-center gap-4 text-xs text-zinc-400">
            <span>On Target (Green)</span><span>Missed (Faded)</span><span>Overdone (Red)</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {muscleCompliance.map((item) => {
            const cls = item.status === "hit" ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300" : item.status === "overdone" ? "border-red-500/60 bg-red-500/15 text-red-300" : "border-zinc-700 bg-zinc-900/60 text-zinc-500 opacity-70";
            return <div key={item.muscle} className={"px-3 py-1.5 rounded-full border text-xs " + cls}><strong>{MUSCLE_LABELS[item.muscle]}</strong> {item.actual} / {item.prescribed} sets</div>;
          })}
        </div>
      </section>
      <div className="space-y-6">
        {days.map((day) => (
          <section key={day.id} className="rounded-2xl border border-zinc-800 bg-[#111618] overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/60">
              {role === "coach" ? <input value={day.dayLabel} onChange={(e) => setDays((prev) => prev.map((d) => (d.id === day.id ? { ...d, dayLabel: e.target.value } : d)))} className="bg-transparent font-semibold text-base text-white outline-none border-b border-transparent focus:border-emerald-500 w-full max-w-sm" /> : <h3 className="font-semibold text-base">{day.dayLabel}</h3>}
              <span className="text-[11px] uppercase tracking-wider text-zinc-500">Left: Coach Plan - Right: Client Log</span>
            </div>
            <div className="divide-y divide-zinc-800/80">
              {day.exercises.map((ex) => {
                const statusCls = ex.completedSets > ex.targetSets ? "text-red-400" : ex.completedSets === ex.targetSets ? "text-emerald-400" : "text-zinc-500";
                return (
                  <div key={ex.id} className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-zinc-800">
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between"><span className="font-semibold text-sm">{ex.exerciseName}</span><span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-400">{MUSCLE_LABELS[ex.muscle]}</span></div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <label className="block"><span className="text-zinc-500">Target Sets</span><input type="number" disabled={role !== "coach"} value={ex.targetSets} onChange={(e) => updateExercise(day.id, ex.id, { targetSets: Number(e.target.value) })} className="mt-1 w-full rounded bg-zinc-950 border border-zinc-800 px-2 py-1" /></label>
                        <label className="block"><span className="text-zinc-500">Rep Range</span><input disabled={role !== "coach"} value={ex.targetReps} onChange={(e) => updateExercise(day.id, ex.id, { targetReps: e.target.value })} className="mt-1 w-full rounded bg-zinc-950 border border-zinc-800 px-2 py-1" /></label>
                        <label className="block"><span className="text-zinc-500">Target RIR</span><input type="number" disabled={role !== "coach"} value={ex.targetRir} onChange={(e) => updateExercise(day.id, ex.id, { targetRir: Number(e.target.value) })} className="mt-1 w-full rounded bg-zinc-950 border border-zinc-800 px-2 py-1" /></label>
                      </div>
                      <input disabled={role !== "coach"} value={ex.coachNote} onChange={(e) => updateExercise(day.id, ex.id, { coachNote: e.target.value })} className="w-full text-xs rounded bg-zinc-950/70 border border-zinc-800 px-2 py-1.5 text-zinc-300" />
                    </div>
                    <div className="p-4 space-y-2 bg-zinc-950/30">
                      <div className="flex items-center justify-between text-xs"><span className="text-zinc-400">Actual Log</span><span className={"font-semibold " + statusCls}>{ex.completedSets} / {ex.targetSets} sets</span></div>
                      <div className="grid grid-cols-4 gap-2 text-xs">
                        <label className="block"><span className="text-zinc-500">Sets Done</span><input type="number" value={ex.completedSets} onChange={(e) => updateExercise(day.id, ex.id, { completedSets: Number(e.target.value) })} className="mt-1 w-full rounded bg-zinc-900 border border-zinc-700 px-2 py-1" /></label>
                        <label className="block"><span className="text-zinc-500">Weight</span><input value={ex.actualWeight} onChange={(e) => updateExercise(day.id, ex.id, { actualWeight: e.target.value })} className="mt-1 w-full rounded bg-zinc-900 border border-zinc-700 px-2 py-1" /></label>
                        <label className="block"><span className="text-zinc-500">Reps</span><input value={ex.actualReps} onChange={(e) => updateExercise(day.id, ex.id, { actualReps: e.target.value })} className="mt-1 w-full rounded bg-zinc-900 border border-zinc-700 px-2 py-1" /></label>
                        <label className="block"><span className="text-zinc-500">RIR</span><input type="number" value={ex.actualRir} onChange={(e) => updateExercise(day.id, ex.id, { actualRir: Number(e.target.value) })} className="mt-1 w-full rounded bg-zinc-900 border border-zinc-700 px-2 py-1" /></label>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
