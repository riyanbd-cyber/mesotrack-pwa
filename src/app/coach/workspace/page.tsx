'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { clearCoachRequest, getSavedCoachRequest, type CoachRequest } from '@/lib/coaching';

type Row = {
  id: string;
  exercise: string;
  sets: number;
  reps: string;
  rir: string;
  done: boolean;
};

const SEED: Row[] = [
  { id: '1', exercise: 'Incline Dumbbell Bench Press', sets: 3, reps: '8-10', rir: '1-2', done: false },
  { id: '2', exercise: 'Chest-Supported T-Bar Row', sets: 3, reps: '8-12', rir: '1-2', done: false },
  { id: '3', exercise: 'Pendulum Calf Raise (Lengthened Partials)', sets: 4, reps: '10-15', rir: '0-1', done: false },
];

const KEY = 'mesotrack_coach_plan_v1';

export default function CoachWorkspacePage() {
  const [req, setReq] = useState<CoachRequest | null>(null);
  const [rows, setRows] = useState<Row[]>(SEED);
  const [name, setName] = useState('');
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
    const trimmed = name.trim();
    if (!trimmed) return;
    persist([
      ...rows,
      { id: String(Date.now()), exercise: trimmed, sets: 3, reps: '8-12', rir: '1-2', done: false },
    ]);
    setName('');
  };

  return (
    <main className="min-h-screen bg-[#0a0d0e] text-zinc-100 px-4 py-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">Coach Workspace</p>
          <h1 className="text-2xl font-bold mt-1">
            {req ? `${req.coachName} · ${req.goal}` : 'Active Plan Preview'}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            {req
              ? `${req.clientName} · ${req.daysPerWeek}d/wk · ${req.contact}`
              : 'No coach assigned yet — previewing split editor'}
          </p>
        </div>
        <div className="flex items-center gap-2">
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
        <div className="flex flex-wrap gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Add exercise (e.g. Cable Lateral Raise)"
            className="flex-1 min-w-[220px] rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={addRow}
            className="px-4 py-2 rounded-lg bg-emerald-500 text-black font-semibold text-sm"
          >
            + Add
          </button>
          <button
            type="button"
            onClick={() => persist(SEED)}
            className="px-3 py-2 rounded-lg border border-zinc-700 text-xs text-zinc-300"
          >
            Reset
          </button>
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
                onChange={() => persist(rows.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
                className="col-span-1 accent-emerald-400"
              />
              <span className={`col-span-5 font-medium ${r.done ? 'line-through text-zinc-500' : 'text-white'}`}>
                {r.exercise}
              </span>
              <input
                type="number"
                min={1}
                max={10}
                value={r.sets}
                onChange={(e) =>
                  persist(rows.map((x, j) => (j === i ? { ...x, sets: Number(e.target.value) || 1 } : x)))
                }
                className="col-span-2 rounded bg-zinc-900 border border-zinc-700 px-2 py-1 text-xs"
              />
              <input
                value={r.reps}
                onChange={(e) => persist(rows.map((x, j) => (j === i ? { ...x, reps: e.target.value } : x)))}
                className="col-span-2 rounded bg-zinc-900 border border-zinc-700 px-2 py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => persist(rows.filter((_, j) => j !== i))}
                className="col-span-2 text-xs text-rose-400 hover:underline"
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <p className="text-xs text-emerald-400">
          {saved ? 'Saved to local workspace' : 'Edit sets, reps, completion, or add exercises above'}
        </p>
      </section>
    </main>
  );
}
