'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { clearCoachRequest, getSavedCoachRequest, type CoachRequest } from '@/lib/coaching';

type Role = 'client' | 'coach';

type Row = {
  id: string;
  exercise: string;
  targetSets: number;
  targetReps: string;
  targetRir: string;
  actualWeight: string;
  actualReps: string;
  done: boolean;
};

const SEED: Row[] = [
  { id: '1', exercise: 'Incline Dumbbell Bench Press', targetSets: 3, targetReps: '8-10', targetRir: '1-2', actualWeight: '', actualReps: '', done: false },
  { id: '2', exercise: 'Chest-Supported T-Bar Row', targetSets: 3, targetReps: '8-12', targetRir: '1-2', actualWeight: '', actualReps: '', done: false },
  { id: '3', exercise: 'Pendulum Calf Raise (Lengthened Partials)', targetSets: 4, targetReps: '10-15', targetRir: '0-1', actualWeight: '', actualReps: '', done: false },
];

const KEY = 'mesotrack_coach_plan_v2';

export default function CoachWorkspacePage() {
  const [req, setReq] = useState<CoachRequest | null>(null);
  const [role, setRole] = useState<Role>('client');
  const [rows, setRows] = useState<Row[]>(SEED);
  const [newExercise, setNewExercise] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setReq(getSavedCoachRequest());
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setRows(JSON.parse(raw));
    } catch {}
  }, []);

  const persist = (next: Row[]) => {
    setRows(next);
    setSaved(true);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };

  const addRow = () => {
    const trimmed = newExercise.trim();
    if (!trimmed) return;
    persist([
      ...rows,
      {
        id: String(Date.now()),
        exercise: trimmed,
        targetSets: 3,
        targetReps: '8-12',
        targetRir: '1-2',
        actualWeight: '',
        actualReps: '',
        done: false,
      },
    ]);
    setNewExercise('');
  };

  const isCoach = role === 'coach';

  return (
    <main className="min-h-screen bg-[#0a0d0e] text-zinc-100 px-4 py-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">
            {isCoach ? 'Coach Edit Mode · Architect' : 'Client Log Mode · Executor'}
          </p>
          <h1 className="text-2xl font-bold mt-1">
            {req ? `${req.coachName} · ${req.goal}` : 'Active Plan Workspace'}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            {req
              ? `${req.clientName} · ${req.daysPerWeek}d/wk · ${req.contact}`
              : 'Previewing RBAC workspace — switch role on the right to test permissions'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setRole('client')}
              className={`px-3 py-1.5 rounded-md font-medium transition ${
                !isCoach ? 'bg-emerald-500 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Client View
            </button>
            <button
              type="button"
              onClick={() => setRole('coach')}
              className={`px-3 py-1.5 rounded-md font-medium transition ${
                isCoach ? 'bg-amber-400 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Coach View
            </button>
          </div>
          <Link href="/app" className="text-xs px-3 py-2 rounded-lg border border-zinc-800 hover:border-zinc-600">
            ← Dashboard
          </Link>
          <Link href="/coaching" className="text-xs px-3 py-2 rounded-lg border border-emerald-500/50 text-emerald-300">
            Switch Coach
          </Link>
          {req && (
            <button
              type="button"
              onClick={() => {
                clearCoachRequest();
                setReq(null);
              }}
              className="text-xs px-3 py-2 rounded-lg border border-rose-500/40 text-rose-300"
            >
              Clear Coach
            </button>
          )}
        </div>
      </div>

      <section className="rounded-2xl border border-zinc-800 bg-[#111618] p-5 space-y-4">
        {isCoach && (
          <div className="flex flex-wrap gap-2 pb-2 border-b border-zinc-800">
            <input
              value={newExercise}
              onChange={(e) => setNewExercise(e.target.value)}
              placeholder="Add prescribed exercise (e.g. Cable Lateral Raise)"
              className="flex-1 min-w-[220px] rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={addRow}
              className="px-4 py-2 rounded-lg bg-amber-400 text-black font-semibold text-sm"
            >
              + Add Exercise
            </button>
            <button
              type="button"
              onClick={() => persist(SEED)}
              className="px-3 py-2 rounded-lg border border-zinc-700 text-xs text-zinc-300"
            >
              Reset Plan
            </button>
          </div>
        )}

        <div className="grid grid-cols-12 gap-2 px-3 text-[11px] uppercase tracking-wider text-zinc-500">
          <span className="col-span-1">Done</span>
          <span className="col-span-4">Exercise</span>
          <span className="col-span-3">Prescribed (Coach)</span>
          <span className="col-span-4">{isCoach ? 'Actions' : 'Your Log (Weight / Reps)'}</span>
        </div>

        <div className="space-y-2">
          {rows.map((r, i) => (
            <div
              key={r.id}
              className="grid grid-cols-12 gap-2 items-center rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 text-sm"
            >
              <input
                type="checkbox"
                checked={r.done}
                disabled={isCoach}
                onChange={() => persist(rows.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
                className="col-span-1 accent-emerald-400 disabled:opacity-40"
              />

              <span className={`col-span-4 font-medium ${r.done && !isCoach ? 'line-through text-zinc-500' : 'text-white'}`}>
                {r.exercise}
              </span>

              {isCoach ? (
                <div className="col-span-3 flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={r.targetSets}
                    onChange={(e) =>
                      persist(rows.map((x, j) => (j === i ? { ...x, targetSets: Number(e.target.value) || 1 } : x)))
                    }
                    className="w-12 rounded bg-zinc-900 border border-amber-500/40 px-1.5 py-1 text-xs"
                  />
                  <input
                    value={r.targetReps}
                    onChange={(e) =>
                      persist(rows.map((x, j) => (j === i ? { ...x, targetReps: e.target.value } : x)))
                    }
                    className="w-16 rounded bg-zinc-900 border border-amber-500/40 px-1.5 py-1 text-xs"
                  />
                  <input
                    value={r.targetRir}
                    onChange={(e) =>
                      persist(rows.map((x, j) => (j === i ? { ...x, targetRir: e.target.value } : x)))
                    }
                    className="w-12 rounded bg-zinc-900 border border-amber-500/40 px-1.5 py-1 text-xs"
                  />
                </div>
              ) : (
                <div className="col-span-3 text-xs text-zinc-300">
                  {r.targetSets} × {r.targetReps} <span className="text-zinc-500">· RIR {r.targetRir}</span>
                </div>
              )}

              {isCoach ? (
                <div className="col-span-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => persist(rows.filter((_, j) => j !== i))}
                    className="text-xs text-rose-400 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="col-span-4 flex gap-2">
                  <input
                    value={r.actualWeight}
                    placeholder="kg"
                    onChange={(e) =>
                      persist(rows.map((x, j) => (j === i ? { ...x, actualWeight: e.target.value } : x)))
                    }
                    className="w-1/2 rounded bg-zinc-900 border border-zinc-700 px-2 py-1 text-xs"
                  />
                  <input
                    value={r.actualReps}
                    placeholder="reps"
                    onChange={(e) =>
                      persist(rows.map((x, j) => (j === i ? { ...x, actualReps: e.target.value } : x)))
                    }
                    className="w-1/2 rounded bg-zinc-900 border border-zinc-700 px-2 py-1 text-xs"
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        <p className="text-xs text-emerald-400">
          {saved
            ? 'Saved to local workspace'
            : isCoach
            ? 'Coach Edit Mode: modify prescribed targets or add/remove exercises.'
            : 'Client Log Mode: targets are locked read-only. Log your weight, reps, and checkmarks.'}
        </p>
      </section>
    </main>
  );
}
