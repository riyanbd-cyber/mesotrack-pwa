"use client";

import { useEffect, useState } from "react";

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
      const normalized = valid.length > 0 ? valid : [1];
      setWeeks(normalized);
      const savedActive = Number(localStorage.getItem(activeKey) || "1");
      setActiveWeek(normalized.includes(savedActive) ? savedActive : normalized[0]);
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
    setWeeks((prev) => Array.from(new Set([...prev, next])).sort((a, b) => a - b));
    setActiveWeek(next);
  }

  function deleteWeek(targetWeek: number) {
    setWeeks((prev) => {
      const remaining = prev.filter((w) => w !== targetWeek);
      const nextWeeks = remaining.length > 0 ? remaining : [1];
      setActiveWeek((current) => {
        if (current !== targetWeek) return current;
        const closer = nextWeeks.find((w) => w < targetWeek) ?? nextWeeks[nextWeeks.length - 1];
        return closer ?? 1;
      });
      return nextWeeks;
    });

    try {
      const suffix = `_w${targetWeek}`;
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(storagePrefix) && k.endsWith(suffix)) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {}
  }

  return { weeks, activeWeek, setActiveWeek, addNextWeek, deleteWeek, hydrated };
}

export function WeekSelector({
  weeks,
  activeWeek,
  onSelectWeek,
  onAddWeek,
  onDeleteWeek,
  label = "Mesocycle Week",
}: {
  weeks: number[];
  activeWeek: number;
  onSelectWeek: (week: number) => void;
  onAddWeek: () => void;
  onDeleteWeek?: (week: number) => void;
  label?: string;
}) {
  function handleDelete(wk: number) {
    if (!onDeleteWeek) return;
    if (weeks.length <= 1) return;
    const ok = window.confirm(`Delete Week ${wk}? Any local draft data for Week ${wk} will be removed.`);
    if (ok) onDeleteWeek(wk);
  }

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-[#050706] px-3 py-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-[#9AA4B2]">
          {label}
        </span>
        {weeks.map((wk) => {
          const active = wk === activeWeek;
          const canDelete = Boolean(onDeleteWeek) && weeks.length > 1;
          return (
            <div
              key={wk}
              className={`inline-flex items-center rounded-lg border transition ${
                active
                  ? "border-emerald-500/35 bg-emerald-500/20 text-[#34d399] shadow-[0_0_12px_rgba(16,185,129,0.2)]"
                  : "border-emerald-500/35 bg-[#080a0d] text-[#9AA4B2] hover:border-emerald-500/35 hover:text-[#34d399]"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectWeek(wk)}
                className="px-2.5 py-1 text-xs font-bold tabular-nums-ui cursor-pointer"
              >
                Week {wk}
              </button>
              {canDelete && (
                <button
                  type="button"
                  onClick={() => handleDelete(wk)}
                  title={`Delete Week ${wk}`}
                  aria-label={`Delete Week ${wk}`}
                  className="pr-2 pl-0.5 py-1 text-[11px] font-bold opacity-65 hover:opacity-100 hover:text-rose-300 cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        {onDeleteWeek && weeks.length > 1 && (
          <button
            type="button"
            onClick={() => handleDelete(activeWeek)}
            className="rounded-lg border border-rose-400/35 bg-rose-500/10 px-2.5 py-1 text-xs font-bold text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
          >
            Delete Week {activeWeek}
          </button>
        )}
        <button
          type="button"
          onClick={onAddWeek}
          className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-[#34d399] hover:bg-emerald-500/25 transition cursor-pointer"
        >
          + Add Week {((weeks[weeks.length - 1] || 1) + 1)}
        </button>
      </div>
    </div>
  );
}
