"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "mesotrack_drop_sets_v1";

export type DropLeg = {
  load: string;
  reps: string;
};

function loadDrops(setKey: string): DropLeg[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const list = raw[setKey];
    if (Array.isArray(list) && list.length > 0) {
      return list.slice(0, 3).map((d: { load?: unknown; reps?: unknown }) => ({
        load: typeof d?.load === "string" ? d.load : "",
        reps: typeof d?.reps === "string" ? d.reps : "",
      }));
    }
  } catch {}
  return [{ load: "", reps: "" }];
}

function saveDrops(setKey: string, legs: DropLeg[]) {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    raw[setKey] = legs;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
  } catch {}
}

export function DropSetSubRows({
  setKey,
  parentLoad = "",
  unit = "kg",
  colSpan = 8,
}: {
  setKey: string;
  parentLoad?: string;
  unit?: string;
  colSpan?: number;
}) {
  const [legs, setLegs] = useState<DropLeg[]>(() => loadDrops(setKey));

  useEffect(() => {
    saveDrops(setKey, legs);
  }, [setKey, legs]);

  function updateLeg(idx: number, field: keyof DropLeg, value: string) {
    setLegs((prev) => prev.map((leg, i) => (i === idx ? { ...leg, [field]: value } : leg)));
  }

  function addDrop() {
    setLegs((prev) => {
      if (prev.length >= 3) return prev;
      const anchor = Number(prev[prev.length - 1]?.load || parentLoad);
      const suggested = anchor > 0 ? String(Math.round((anchor * 0.8) * 2) / 2) : "";
      return [...prev, { load: suggested, reps: "" }];
    });
  }

  function removeLeg(idx: number) {
    setLegs((prev) => (prev.length <= 1 ? [{ load: "", reps: "" }] : prev.filter((_, i) => i !== idx)));
  }

  const totalVolume = legs.reduce((sum, leg) => {
    const l = Number(leg.load);
    const r = Number(leg.reps);
    return l > 0 && r > 0 ? sum + l * r : sum;
  }, 0);

  return (
    <tr className="bg-[#050706] border-b border-amber-400/20">
      <td colSpan={colSpan} className="px-3 py-2 pl-9">
        <div className="flex flex-col gap-1.5 border-l-2 border-emerald-500/45 pl-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0 flex-wrap text-[11px]">
            <span className="font-bold uppercase tracking-wider text-[#34d399]">
              Drop Chain ({legs.length} {legs.length === 1 ? "drop" : "drops"})
            </span>
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              {totalVolume > 0 && (
                <span className="text-[#9AA4B2] tabular-nums-ui">
                  Drop Vol: <strong className="text-[#34d399]">{totalVolume}</strong> {unit}
                </span>
              )}
              {legs.length < 3 && (
                <button
                  type="button"
                  onClick={addDrop}
                  className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-bold text-[#34d399] hover:bg-amber-500/25 cursor-pointer"
                >
                  + Add Drop
                </button>
              )}
            </div>
          </div>

          {legs.map((leg, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-1.5 min-w-0 flex-wrap text-xs">
              <span className="w-8 font-extrabold text-[#34d399] tabular-nums-ui">
                ↓{idx + 1}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                value={leg.load}
                onChange={(e) => updateLeg(idx, "load", e.target.value)}
                placeholder={"Load (" + unit + ")"}
                className="w-24 rounded-md border border-emerald-500/35 bg-[#080a0d] px-2 py-1 text-[#34d399] tabular-nums-ui"
              />
              <input
                type="number"
                inputMode="numeric"
                value={leg.reps}
                onChange={(e) => updateLeg(idx, "reps", e.target.value)}
                placeholder="Reps"
                className="w-20 rounded-md border border-emerald-500/35 bg-[#080a0d] px-2 py-1 text-[#34d399] tabular-nums-ui"
              />
              <span className="text-[11px] text-[#7E8896]">TO FAIL</span>
              <button
                type="button"
                onClick={() => removeLeg(idx)}
                className="ml-auto rounded-md border border-emerald-500/35 px-2 py-0.5 text-[11px] text-[#9AA4B2] hover:text-rose-200 cursor-pointer"
                title="Remove drop"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </td>
    </tr>
  );
}
