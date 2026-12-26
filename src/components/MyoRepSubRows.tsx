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
    <tr className="[color-scheme:dark] bg-[#050706] border-b border-emerald-500/45">
      <td colSpan={colSpan} className="[color-scheme:dark] px-3 py-2 pl-9">
        <div className="[color-scheme:dark] flex flex-col gap-1.5 border-l-2 border-emerald-500/45 pl-3">
          <div className="[color-scheme:dark] flex flex-wrap items-center justify-between gap-1.5 min-w-0 flex-wrap text-[11px]">
            <span className="[color-scheme:dark] font-bold uppercase tracking-wider text-[#34d399]">
              Myo Mini-Sets ({minis.length}) · Same Load{parentLoad ? ` (${parentLoad} ${unit})` : ""}
            </span>
            <div className="[color-scheme:dark] flex items-center gap-1.5 min-w-0 flex-wrap">
              {totalReps > 0 && (
                <span className="[color-scheme:dark] text-[#34d399] tabular-nums-ui">
                  Total Reps: <strong className="[color-scheme:dark] text-[#34d399]">{totalReps}</strong>
                  {totalVolume > 0 ? ` · Vol: ${totalVolume} ${unit}` : ""}
                </span>
              )}
              {minis.length < 5 && (
                <button
                  type="button"
                  onClick={addMini}
                  className="[color-scheme:dark] rounded-md border border-emerald-500/45 bg-[#050706] px-2 py-0.5 font-bold text-[#34d399] hover:bg-[#050706] cursor-pointer"
                >
                  + Mini-Set
                </button>
              )}
            </div>
          </div>

          <div className="[color-scheme:dark] flex flex-wrap items-center gap-1.5 min-w-0 flex-wrap text-xs">
            {minis.map((mini, idx) => (
              <div
                key={idx}
                className="[color-scheme:dark] flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-[#050706] px-2 py-1"
              >
                <span className="[color-scheme:dark] font-extrabold text-[#34d399] tabular-nums-ui">
                  M{idx + 1}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={mini.reps}
                  onChange={(e) => updateMini(idx, e.target.value)}
                  placeholder="Reps"
                  className="[color-scheme:dark] w-16 rounded border border-emerald-500/45 bg-[#050706] px-1.5 py-0.5 text-[#34d399] tabular-nums-ui"
                />
                <button
                  type="button"
                  onClick={() => removeMini(idx)}
                  className="[color-scheme:dark] rounded px-1 text-[11px] text-[#34d399] hover:text-[#34d399] cursor-pointer"
                  title="Remove mini-set"
                >
                  ×
                </button>
              </div>
            ))}
            <span className="[color-scheme:dark] text-[11px] text-[#34d399]">Short rest · same weight</span>
          </div>
        </div>
      </td>
    </tr>
  );
}
