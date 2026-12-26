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
    <tr className="[color-scheme:dark] bg-[#050706] border-b border-emerald-500/45">
      <td colSpan={colSpan} className="[color-scheme:dark] px-3 py-2 pl-9">
        <div className="[color-scheme:dark] flex flex-col gap-1.5 border-l-2 border-emerald-500/45 pl-3">
          <div className="[color-scheme:dark] flex flex-wrap items-center justify-between gap-1.5 min-w-0 flex-wrap text-[11px]">
            <span className="[color-scheme:dark] font-bold uppercase tracking-wider text-[#34d399]">
              Drop Chain ({legs.length} {legs.length === 1 ? "drop" : "drops"})
            </span>
            <div className="[color-scheme:dark] flex items-center gap-1.5 min-w-0 flex-wrap">
              {totalVolume > 0 && (
                <span className="[color-scheme:dark] text-[#34d399] tabular-nums-ui">
                  Drop Vol: <strong className="[color-scheme:dark] text-[#34d399]">{totalVolume}</strong> {unit}
                </span>
              )}
              {legs.length < 3 && (
                <button
                  type="button"
                  onClick={addDrop}
                  className="[color-scheme:dark] rounded-md border border-emerald-500/45 bg-[#050706] px-2 py-0.5 font-bold text-[#34d399] hover:bg-[#050706] cursor-pointer"
                >
                  + Add Drop
                </button>
              )}
            </div>
          </div>

          {legs.map((leg, idx) => (
            <div key={idx} className="[color-scheme:dark] flex flex-wrap items-center gap-1.5 min-w-0 flex-wrap text-xs">
              <span className="[color-scheme:dark] w-8 font-extrabold text-[#34d399] tabular-nums-ui">
                ↓{idx + 1}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                value={leg.load}
                onChange={(e) => updateLeg(idx, "load", e.target.value)}
                placeholder={"Load (" + unit + ")"}
                className="[color-scheme:dark] w-24 rounded-md border border-emerald-500/45 bg-[#050706] px-2 py-1 text-[#34d399] tabular-nums-ui"
              />
              <input
                type="number"
                inputMode="numeric"
                value={leg.reps}
                onChange={(e) => updateLeg(idx, "reps", e.target.value)}
                placeholder="Reps"
                className="[color-scheme:dark] w-20 rounded-md border border-emerald-500/45 bg-[#050706] px-2 py-1 text-[#34d399] tabular-nums-ui"
              />
              <span className="[color-scheme:dark] text-[11px] text-[#34d399]">TO FAIL</span>
              <button
                type="button"
                onClick={() => removeLeg(idx)}
                className="[color-scheme:dark] ml-auto rounded-md border border-emerald-500/45 px-2 py-0.5 text-[11px] text-[#34d399] hover:text-[#34d399] cursor-pointer"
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
