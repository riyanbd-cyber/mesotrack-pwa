"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "mesotrack_myo_reps_v1";

export type MyoMiniSet = {
  reps: string;
};

function loadMinis(setKey: string): MyoMiniSet[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const list = raw[setKey];
    if (Array.isArray(list) && list.length > 0) {
      return list.slice(0, 5).map((m: { reps?: unknown }) => ({
        reps: typeof m?.reps === "string" ? m.reps : "",
      }));
    }
  } catch {}
  return [{ reps: "" }];
}

function saveMinis(setKey: string, minis: MyoMiniSet[]) {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    raw[setKey] = minis;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
  } catch {}
}

export function MyoRepSubRows({
  setKey,
  parentLoad = "",
  parentReps = "",
  unit = "kg",
  colSpan = 8,
}: {
  setKey: string;
  parentLoad?: string;
  parentReps?: string;
  unit?: string;
  colSpan?: number;
}) {
  const [minis, setMinis] = useState<MyoMiniSet[]>(() => loadMinis(setKey));

  useEffect(() => {
    saveMinis(setKey, minis);
  }, [setKey, minis]);

  function updateMini(idx: number, value: string) {
    setMinis((prev) => prev.map((m, i) => (i === idx ? { reps: value } : m)));
  }

  function addMini() {
    setMinis((prev) => (prev.length >= 5 ? prev : [...prev, { reps: "" }]));
  }

  function removeMini(idx: number) {
    setMinis((prev) =>
      prev.length <= 1 ? [{ reps: "" }] : prev.filter((_, i) => i !== idx)
    );
  }

  const baseReps = Number(parentReps) || 0;
  const miniRepsSum = minis.reduce((sum, m) => sum + (Number(m.reps) || 0), 0);
  const totalReps = baseReps + miniRepsSum;
  const loadNum = Number(parentLoad) || 0;
  const totalVolume = loadNum > 0 && totalReps > 0 ? loadNum * totalReps : 0;

  return (
    <tr className="bg-[#0a1216]/90 border-b border-emerald-500/30">
      <td colSpan={colSpan} className="px-3 py-2 pl-9">
        <div className="flex flex-col gap-1.5 border-l-2 border-emerald-500/30 pl-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0 flex-wrap text-[11px]">
            <span className="font-bold uppercase tracking-wider text-emerald-200">
              Myo Mini-Sets ({minis.length}) · Same Load{parentLoad ? ` (${parentLoad} ${unit})` : ""}
            </span>
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              {totalReps > 0 && (
                <span className="text-[#9AA4B2] tabular-nums-ui">
                  Total Reps: <strong className="text-white">{totalReps}</strong>
                  {totalVolume > 0 ? ` · Vol: ${totalVolume} ${unit}` : ""}
                </span>
              )}
              {minis.length < 5 && (
                <button
                  type="button"
                  onClick={addMini}
                  className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-200 hover:bg-emerald-500/15 cursor-pointer"
                >
                  + Mini-Set
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-wrap text-xs">
            {minis.map((mini, idx) => (
              <div
                key={idx}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#080a0d] px-2 py-1"
              >
                <span className="font-extrabold text-emerald-200 tabular-nums-ui">
                  M{idx + 1}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={mini.reps}
                  onChange={(e) => updateMini(idx, e.target.value)}
                  placeholder="Reps"
                  className="w-16 rounded border border-white/15 bg-[#0c1116] px-1.5 py-0.5 text-white tabular-nums-ui"
                />
                <button
                  type="button"
                  onClick={() => removeMini(idx)}
                  className="rounded px-1 text-[11px] text-[#9AA4B2] hover:text-emerald-200 cursor-pointer"
                  title="Remove mini-set"
                >
                  ×
                </button>
              </div>
            ))}
            <span className="text-[11px] text-[#7E8896]">Short rest · same weight</span>
          </div>
        </div>
      </td>
    </tr>
  );
}
