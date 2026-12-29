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
        if (k && k.startsWith(storagePrefix) && (k.endsWith(suffix) || k.endsWith(`_week_${targetWeek}`))) {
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
    const ok = window.confirm(`Delete Week ${wk}? Everything logged in it will be removed.`);
    if (ok) onDeleteWeek(wk);
  }

  return (
    <div role="group" aria-label={label} className="mb-3 flex flex-wrap items-center gap-1.5">
      {weeks.map((wk) => {
        const active = wk === activeWeek;
        return (
          <div
            key={wk}
            className={`inline-flex items-center rounded-full text-sm font-medium transition ${
              active ? "bg-field text-fg" : "text-muted hover:text-fg"
            }`}
          >
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelectWeek(wk)}
              className="cursor-pointer px-3 py-1.5 tabular-nums-ui"
            >
              Week {wk}
            </button>
            {active && onDeleteWeek && weeks.length > 1 && (
              <button
                type="button"
                onClick={() => handleDelete(wk)}
                aria-label={`Delete Week ${wk}`}
                className="cursor-pointer py-1.5 pl-0.5 pr-3 text-muted hover:text-rose-300"
              >
                ×
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={onAddWeek}
        className="cursor-pointer rounded-full px-3 py-1.5 text-sm font-medium text-muted transition hover:text-fg"
      >
        + Add week
      </button>
    </div>
  );
}
