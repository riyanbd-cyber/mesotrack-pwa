"use client";

import { useEffect, useState } from "react";

const WEEKS_KEY = "mesotrack_weeks_v1";
const ACTIVE_WEEK_KEY = "mesotrack_active_week_v1";

function loadWeeks(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(WEEKS_KEY) || "[]");
    if (Array.isArray(raw) && raw.length > 0) {
      const cleaned = Array.from(new Set(raw.map(Number).filter((n) => Number.isFinite(n) && n >= 1))).sort((a, b) => a - b);
      if (cleaned.length > 0) return cleaned;
    }
  } catch {}
  return [1];
}

export function useWeekState(storagePrefix = "mesotrack") {
  const weeksKey = `${storagePrefix}_weeks_v1`;
  const activeKey = `${storagePrefix}_active_week_v1`;
  const [weeks, setWeeks] = useState<number[]>([1]);
  const [activeWeek, setActiveWeek] = useState<number>(1);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const savedWeeks = JSON.parse(localStorage.getItem(weeksKey) || "[]");
      const valid = Array.isArray(savedWeeks) && savedWeeks.length > 0
        ? Array.from(new Set(savedWeeks.map(Number).filter((n) => Number.isFinite(n) && n >= 1))).sort((a, b) => a - b)
        : [1];
      setWeeks(valid.length > 0 ? valid : [1]);
      const savedActive = Number(localStorage.getItem(activeKey) || "1");
      setActiveWeek(valid.includes(savedActive) ? savedActive : (valid[0] || 1));
    } catch {}
    setHydrated(true);
  }, [weeksKey, activeKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(weeksKey, JSON.stringify(weeks));
      localStorage.setItem(activeKey, String(activeWeek));
    } catch {}
  }, [weeks, activeWeek, hydrated, weeksKey, activeKey]);

  function addNextWeek() {
    const next = (weeks[weeks.length - 1] || 1) + 1;
    setWeeks((prev) => [...prev, next]);
    setActiveWeek(next);
  }

  return { weeks, activeWeek, setActiveWeek, addNextWeek, hydrated };
}

export function WeekSelector({
  weeks,
  activeWeek,
  onSelectWeek,
  onAddWeek,
  label = "Mesocycle Week",
}: {
  weeks: number[];
  activeWeek: number;
  onSelectWeek: (week: number) => void;
  onAddWeek: () => void;
  label?: string;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b1015]/80 px-3 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-[#9AA4B2]">
          {label}
        </span>
        {weeks.map((wk) => {
          const active = wk === activeWeek;
          return (
            <button
              key={wk}
              type="button"
              onClick={() => onSelectWeek(wk)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums-ui transition cursor-pointer ${
                active
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.2)]"
                  : "border-white/10 bg-[#080a0d] text-[#9AA4B2] hover:border-white/25 hover:text-white"
              }`}
            >
              Week {wk}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onAddWeek}
        className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition cursor-pointer"
      >
        + Add Week {((weeks[weeks.length - 1] || 1) + 1)}
      </button>
    </div>
  );
}
