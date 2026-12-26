"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "mesotrack_target_overrides_v1";

type TargetPref = { minReps: number; maxReps: number; rir: number };

function loadPrefs(key: string, fallback: TargetPref): TargetPref {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const item = raw[key];
    if (
      item &&
      typeof item.minReps === "number" &&
      typeof item.maxReps === "number" &&
      typeof item.rir === "number"
    ) {
      return item;
    }
  } catch {}
  return fallback;
}

export function TargetRangeControl({
  targetKey,
  defaultMin = 8,
  defaultMax = 12,
  defaultRir = 1,
  onSaveTarget,
}: {
  targetKey: string;
  defaultMin?: number;
  defaultMax?: number;
  defaultRir?: number;
  onSaveTarget?: (next: { minReps: number; maxReps: number; rir: number }) => void | Promise<void>;
}) {
  const [pref, setPref] = useState<TargetPref>(() =>
    loadPrefs(targetKey, { minReps: defaultMin, maxReps: defaultMax, rir: defaultRir })
  );
  const [open, setOpen] = useState(false);
  const [minDraft, setMinDraft] = useState(String(pref.minReps));
  const [maxDraft, setMaxDraft] = useState(String(pref.maxReps));
  const [rirDraft, setRirDraft] = useState(String(pref.rir));

  useEffect(() => {
    setMinDraft(String(pref.minReps));
    setMaxDraft(String(pref.maxReps));
    setRirDraft(String(pref.rir));
  }, [pref]);

  function saveTarget(e: React.FormEvent) {
    e.preventDefault();
    const minReps = Math.max(1, Math.min(100, Math.round(Number(minDraft) || pref.minReps)));
    const maxReps = Math.max(minReps, Math.min(100, Math.round(Number(maxDraft) || pref.maxReps)));
    const rir = Math.max(0, Math.min(10, Math.round(Number(rirDraft) ?? pref.rir)));
    const next = { minReps, maxReps, rir };
    setPref(next);
    void onSaveTarget?.(next);
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      raw[targetKey] = next;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
    } catch {}
    setOpen(false);
  }

  return (
    <div className="relative inline-flex flex-col items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg border border-emerald-500/35 bg-[#11151B] px-2.5 py-1 text-xs font-semibold text-[#34d399] hover:border-emerald-500/35 cursor-pointer tabular-nums-ui"
        title="Edit rep range and RIR"
      >
        {pref.minReps}–{pref.maxReps} @ {pref.rir} RIR
      </button>

      {open && (
        <form
          onSubmit={saveTarget}
          className="fixed left-1/2 top-1/2 z-50 w-72 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-emerald-500/35 bg-[#0c1116] p-4 shadow-2xl"
        >
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#34d399]">
            Edit Target Range
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <label className="flex flex-col gap-1 text-[#9AA4B2]">
              <span>Min Reps</span>
              <input
                type="number"
                min={1}
                max={100}
                value={minDraft}
                onChange={(e) => setMinDraft(e.target.value)}
                className="rounded-lg border border-emerald-500/35 bg-[#080a0d] px-2 py-1.5 font-bold text-[#34d399] tabular-nums-ui"
              />
            </label>
            <label className="flex flex-col gap-1 text-[#9AA4B2]">
              <span>Max Reps</span>
              <input
                type="number"
                min={1}
                max={100}
                value={maxDraft}
                onChange={(e) => setMaxDraft(e.target.value)}
                className="rounded-lg border border-emerald-500/35 bg-[#080a0d] px-2 py-1.5 font-bold text-[#34d399] tabular-nums-ui"
              />
            </label>
            <label className="flex flex-col gap-1 text-[#9AA4B2]">
              <span>RIR</span>
              <input
                type="number"
                min={0}
                max={10}
                value={rirDraft}
                onChange={(e) => setRirDraft(e.target.value)}
                className="rounded-lg border border-emerald-500/35 bg-[#080a0d] px-2 py-1.5 font-bold text-[#34d399] tabular-nums-ui"
              />
            </label>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-[#34d399] py-1.5 text-xs font-extrabold text-[#05110B] cursor-pointer"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 rounded-lg border border-emerald-500/35 bg-[#050706] py-1.5 text-xs font-semibold text-[#C6CED8] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
