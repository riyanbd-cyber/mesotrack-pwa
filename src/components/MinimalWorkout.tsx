'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

type SetRow = { id: number; load: number; reps: number; done: boolean };
type Exercise = { name: string; target: string; rir: string; sets: SetRow[] };

const INITIAL: Exercise[] = [
  {
    name: 'Wide-Grip Cable Pulldown',
    target: '3 × 8–12',
    rir: 'RIR 1',
    sets: [
      { id: 1, load: 55, reps: 10, done: false },
      { id: 2, load: 55, reps: 10, done: false },
      { id: 3, load: 55, reps: 9, done: false },
    ],
  },
  {
    name: 'Iliac Cable Row',
    target: '3 × 10–12',
    rir: 'RIR 1',
    sets: [
      { id: 1, load: 40, reps: 12, done: false },
      { id: 2, load: 40, reps: 11, done: false },
      { id: 3, load: 40, reps: 10, done: false },
    ],
  },
];

export default function MinimalWorkout() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [exercises, setExercises] = useState<Exercise[]>(INITIAL);
  const [activeIdx, setActiveIdx] = useState(0);
  const [restSec, setRestSec] = useState(0);

  useEffect(() => {
    const t = localStorage.getItem('meso_theme');
    if (t === 'light' || t === 'dark') setTheme(t);
  }, []);

  useEffect(() => {
    if (restSec <= 0) return;
    const id = setInterval(() => setRestSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [restSec]);

  const toggleTheme = () =>
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('meso_theme', next);
      return next;
    });

  const toggleSet = (exIdx: number, setId: number) => {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, done: !s.done } : s)),
            }
      )
    );
    setRestSec(120);
  };

  const d = theme === 'dark';
  const shell = d ? 'bg-[#070A09] text-white' : 'bg-[#F3F6F4] text-slate-950';
  const card = d ? 'bg-[#121715] border-white/10' : 'bg-white border-slate-900/10 shadow-sm';
  const muted = d ? 'text-white/60' : 'text-slate-600';
  const cta = d ? 'bg-[#22C55E] text-[#052E16]' : 'bg-[#16A34A] text-white';
  const ex = exercises[activeIdx];
  const mins = Math.floor(restSec / 60);
  const secs = String(restSec % 60).padStart(2, '0');

  return (
    <div className={`min-h-screen px-4 py-6 ${shell}`}>
      <div className={`mx-auto flex min-h-[82vh] w-full max-w-[460px] flex-col justify-between rounded-[34px] border p-6 ${card}`}>
        <div>
          <div className="flex items-center justify-between gap-2">
            <Link href="/app/diet" className="rounded-full border border-current/15 px-3 py-1.5 text-xs">‹ Diet</Link>
            <div className="flex gap-1">
              {exercises.map((item, i) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setActiveIdx(i)}
                  className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold ${activeIdx === i ? cta : muted}`}
                >
                  Ex {i + 1}
                </button>
              ))}
            </div>
            <button type="button" onClick={toggleTheme} className="cursor-pointer rounded-full border border-emerald-500/30 px-3 py-1.5 text-xs font-semibold">
              {d ? 'Light' : 'Dark'}
            </button>
          </div>
          <div className="mt-8 space-y-5">
            <div>
              <h1 className="text-[26px] font-bold tracking-tight">{ex.name}</h1>
              <p className={`mt-1 text-xs font-medium ${muted}`}>{ex.target} · {ex.rir}</p>
            </div>
            <div className={`divide-y rounded-2xl border ${card}`}>
              {ex.sets.map((s) => (
                <div key={s.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className={muted}>Set {s.id}</span>
                  <span className="font-semibold tabular-nums">{s.load} kg × {s.reps}</span>
                  <button
                    type="button"
                    onClick={() => toggleSet(activeIdx, s.id)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold ${s.done ? cta : 'border border-current/20'}`}
                  >
                    {s.done ? 'Done' : 'Log'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-8 space-y-3">
          {restSec > 0 && (
            <div className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm ${card}`}>
              <span className={muted}>Rest Timer</span>
              <span className="font-bold tabular-nums">{mins}:{secs}</span>
              <button type="button" onClick={() => setRestSec(0)} className="cursor-pointer text-xs font-semibold text-emerald-500">Skip</button>
            </div>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setActiveIdx((i) => (i + 1) % exercises.length)}
              className={`w-full cursor-pointer rounded-full py-3.5 text-sm font-semibold ${cta}`}
            >
              Next Exercise
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
