"use client";

import { useEffect, useMemo, useState } from "react";

export type RhythmMode = "standard" | "ramadan" | "eid" | "travel";

const CALM_KEY = "mesotrack_calm_mode_v1";
const RHYTHM_KEY = "mesotrack_rhythm_mode_v1";
const MUSCLE_KEY = "mesotrack_muscle_focus_v1";

const RHYTHM_META: Record<
  RhythmMode,
  {
    label: string;
    window: string;
    carbNote: string;
    hydrationNote: string;
  }
> = {
  standard: {
    label: "Standard",
    window: "Pre-lift → Intra → Post-lift → Night cap",
    carbNote: "Keep ~55–65% of daily carbs anchored around training.",
    hydrationNote: "3.5–4.5L water + ORS on heavy sweat days.",
  },
  ramadan: {
    label: "Ramadan",
    window: "Suhoor anchor → Iftar split + lift → Post-Taraweeh refuel",
    carbNote: "Front-load slow carbs & protein at Suhoor; split post-Iftar carbs around lifting.",
    hydrationNote: "Electrolytes + steady water between Iftar and Suhoor.",
  },
  eid: {
    label: "Eid",
    window: "Controlled feast → Protein floor → Evening reset",
    carbNote: "Measure your portions on rich dishes; keep protein target locked before sweets.",
    hydrationNote: "Pair salty/rich meals with extra potassium & water.",
  },
  travel: {
    label: "Travel",
    window: "Portable protein → Flexible dining → Hotel pump",
    carbNote: "Prioritize eggs, grilled meats, yogurt/milk, and measured rice/bread portions.",
    hydrationNote: "Carry rehydration salts for flights & transit days.",
  },
};

const DEFAULT_MUSCLES: Record<string, "trained" | "lagging" | "ready"> = {
  chest: "trained",
  shoulders: "lagging",
  arms: "ready",
  abs: "ready",
  quads: "trained",
  back: "lagging",
  hamstrings: "ready",
  calves: "lagging",
};

const MUSCLE_LABELS: Record<string, string> = {
  chest: "Chest",
  shoulders: "Side / Front Delts",
  arms: "Biceps & Triceps",
  abs: "Core / Abs",
  quads: "Quads",
  back: "Upper Back & Lats",
  hamstrings: "Hamstrings",
  calves: "Calves (Pendulum / Seated)",
};

export function useCalmMode() {
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    try {
      setCalm(localStorage.getItem(CALM_KEY) === "1");
    } catch {}
  }, []);

  function toggleCalm() {
    setCalm((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(CALM_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  }

  return { calm, toggleCalm };
}

export function SacredCalmBanner({
  calm,
  onToggle,
}: {
  calm: boolean;
  onToggle: () => void;
}) {
  const [lockedPeace, setLockedPeace] = useState(false);

  return (
    <div
      className={`rounded-2xl border p-4 transition ${
        calm
          ? "border-emerald-500/30 bg-[#0c1412] text-emerald-100"
          : "border-white/10 bg-[#11151B]/85 text-[#C6CED8]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300/90">
            Sacred Calm · Masjid &amp; Iron
          </p>
          <p className="text-xs text-[#B8C2CE]">
            {lockedPeace
              ? "Day locked in gratitude and stillness. Rest deeply—tomorrow’s work is earned."
              : "Alhamdulillah for health, strength, and discipline—show up honest, leave no ego."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLockedPeace((v) => !v)}
            className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
          >
            {lockedPeace ? "✓ Locked" : "Lock Day in Peace"}
          </button>
          <button
            type="button"
            onClick={onToggle}
            className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
              calm
                ? "border-amber-300/40 bg-amber-500/15 text-amber-200"
                : "border-white/15 bg-white/[0.04] text-white hover:border-emerald-400/40"
            }`}
          >
            {calm ? "Candlelight: ON" : "Calm Mode"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function RhythmAdaptationCard() {
  const [mode, setMode] = useState<RhythmMode>("standard");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RHYTHM_KEY) as RhythmMode | null;
      if (saved && RHYTHM_META[saved]) setMode(saved);
    } catch {}
  }, []);

  function selectMode(next: RhythmMode) {
    setMode(next);
    try {
      localStorage.setItem(RHYTHM_KEY, next);
    } catch {}
  }

  const meta = RHYTHM_META[mode];

  return (
    <div className="rounded-2xl border border-white/10 bg-[#11151B] p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
            Adaptive Schedule Engine
          </p>
          <h3 className="text-base font-bold text-white">
            Eid · Ramadan · Travel Shift
          </h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(RHYTHM_META) as RhythmMode[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => selectMode(key)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                mode === key
                  ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200"
                  : "border-white/10 bg-[#090b0e] text-[#9AA4B2] hover:text-white"
              }`}
            >
              {RHYTHM_META[key].label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
        <div className="rounded-xl border border-white/10 bg-[#090b0e] p-3">
          <p className="text-[10px] uppercase tracking-wider text-[#9AA4B2]">Meal Window</p>
          <p className="mt-1 font-medium text-white">{meta.window}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#090b0e] p-3">
          <p className="text-[10px] uppercase tracking-wider text-[#9AA4B2]">Carb &amp; Protein Rule</p>
          <p className="mt-1 text-[#C6CED8]">{meta.carbNote}</p>
        </div>
        <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-3">
          <p className="text-[10px] uppercase tracking-wider text-amber-300">Hydration Anchor</p>
          <p className="mt-1 text-amber-100">{meta.hydrationNote}</p>
        </div>
      </div>
    </div>
  );
}

export function MesocycleChapterTimeline() {
  const chapters = [
    {
      weeks: "W1–W2",
      name: "Accumulation",
      rir: "RIR 2–3",
      badge: "Volume Base",
      status: "done" as const,
    },
    {
      weeks: "W3–W4",
      name: "Intensification",
      rir: "RIR 1–2",
      badge: "Overload Lock",
      status: "active" as const,
    },
    {
      weeks: "W5",
      name: "Deload",
      rir: "RIR 3–4",
      badge: "Joint Reset",
      status: "upcoming" as const,
    },
    {
      weeks: "W6",
      name: "Peak / Proof",
      rir: "RIR 0–1",
      badge: "Stage Ready",
      status: "upcoming" as const,
    },
  ];

  return (
    <div className="rounded-2xl border border-white/10 bg-[#11151B] p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
            Expedition Map
          </p>
          <h3 className="text-base font-bold text-white">Mesocycle Chapters</h3>
        </div>
        <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 tabular-nums-ui">
          RIR-Earned Badges
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {chapters.map((ch) => (
          <div
            key={ch.weeks}
            className={`rounded-xl border p-3.5 transition ${
              ch.status === "active"
                ? "border-emerald-400/65 bg-emerald-500/12"
                : ch.status === "done"
                ? "border-emerald-500/25 bg-[#090b0e]"
                : "border-white/10 bg-[#090b0e]/70"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] tabular-nums-ui">
              <span className="font-bold text-emerald-300">{ch.weeks}</span>
              <span className="text-[#9AA4B2]">{ch.rir}</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-white">{ch.name}</p>
            <p className="mt-1 text-[11px] text-[#9AA4B2]">🏅 {ch.badge}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MuscleMapHeatOverlay() {
  const [stateMap, setStateMap] = useState<Record<string, "trained" | "lagging" | "ready">>(
    DEFAULT_MUSCLES
  );
  const [selected, setSelected] = useState<string>("shoulders");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(MUSCLE_KEY);
      if (raw) setStateMap((prev) => ({ ...prev, ...(JSON.parse(raw) as Record<string, "trained" | "lagging" | "ready">) }));
    } catch {}
  }, []);

  function cycleMuscle(key: string) {
    setSelected(key);
    setStateMap((prev) => {
      const order: Array<"trained" | "lagging" | "ready"> = ["trained", "lagging", "ready"];
      const nextStatus = order[(order.indexOf(prev[key] ?? "ready") + 1) % order.length];
      const next = { ...prev, [key]: nextStatus };
      try {
        localStorage.setItem(MUSCLE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function fill(key: string) {
    const s = stateMap[key];
    if (s === "trained") return "#10b981";
    if (s === "lagging") return "#f59e0b";
    return "#334155";
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#11151B] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
            Weekly Dosage Telemetry
          </p>
          <h3 className="text-base font-bold text-white">Muscle-Map Heat Overlay</h3>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Trained
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Lagging
          </span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-600" /> Ready
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-center">
        <div className="flex items-center justify-around rounded-xl border border-white/10 bg-[#090b0e] p-4">
          {/* Front Silhouette */}
          <svg viewBox="0 0 120 210" className="h-44 w-28" aria-label="Front muscle map">
            <circle cx="60" cy="20" r="11" fill="#1e293b" />
            <rect
              x="39"
              y="36"
              width="42"
              height="24"
              rx="8"
              fill={fill("chest")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("chest")}
            />
            <circle
              cx="30"
              cy="46"
              r="9"
              fill={fill("shoulders")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("shoulders")}
            />
            <circle
              cx="90"
              cy="46"
              r="9"
              fill={fill("shoulders")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("shoulders")}
            />
            <rect
              x="21"
              y="58"
              width="13"
              height="44"
              rx="6"
              fill={fill("arms")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("arms")}
            />
            <rect
              x="86"
              y="58"
              width="13"
              height="44"
              rx="6"
              fill={fill("arms")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("arms")}
            />
            <rect
              x="46"
              y="64"
              width="28"
              height="44"
              rx="6"
              fill={fill("abs")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("abs")}
            />
            <rect
              x="40"
              y="112"
              width="17"
              height="54"
              rx="7"
              fill={fill("quads")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("quads")}
            />
            <rect
              x="63"
              y="112"
              width="17"
              height="54"
              rx="7"
              fill={fill("quads")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("quads")}
            />
            <rect
              x="42"
              y="170"
              width="13"
              height="30"
              rx="5"
              fill={fill("calves")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("calves")}
            />
            <rect
              x="65"
              y="170"
              width="13"
              height="30"
              rx="5"
              fill={fill("calves")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("calves")}
            />
          </svg>

          {/* Back Silhouette */}
          <svg viewBox="0 0 120 210" className="h-44 w-28" aria-label="Back muscle map">
            <circle cx="60" cy="20" r="11" fill="#1e293b" />
            <path
              d="M36 38 L84 38 L76 106 L44 106 Z"
              fill={fill("back")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("back")}
            />
            <rect
              x="40"
              y="112"
              width="17"
              height="54"
              rx="7"
              fill={fill("hamstrings")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("hamstrings")}
            />
            <rect
              x="63"
              y="112"
              width="17"
              height="54"
              rx="7"
              fill={fill("hamstrings")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("hamstrings")}
            />
            <rect
              x="42"
              y="170"
              width="13"
              height="30"
              rx="5"
              fill={fill("calves")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("calves")}
            />
            <rect
              x="65"
              y="170"
              width="13"
              height="30"
              rx="5"
              fill={fill("calves")}
              className="cursor-pointer transition-colors"
              onClick={() => cycleMuscle("calves")}
            />
          </svg>
        </div>

        <div className="space-y-2">
          <p className="text-xs text-[#9AA4B2]">
            Tap any muscle on the silhouette—or pill below—to cycle{" "}
            <span className="text-white font-semibold">Trained → Lagging → Ready</span>.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(MUSCLE_LABELS).map((k) => {
              const st = stateMap[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => cycleMuscle(k)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    selected === k ? "ring-1 ring-white/50 " : ""
                  }${
                    st === "trained"
                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                      : st === "lagging"
                      ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                      : "border-white/10 bg-[#090b0e] text-[#9AA4B2]"
                  }`}
                >
                  {MUSCLE_LABELS[k]}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PlateBarLoaderVisualizer() {
  const [unit, setUnit] = useState<"kg" | "lb">("kg");
  const [totalWeight, setTotalWeight] = useState<number>(100);

  const plates = useMemo(() => {
    const bar = unit === "kg" ? 20 : 45;
    const denoms = unit === "kg" ? [20, 15, 10, 5, 2.5, 1.25] : [45, 35, 25, 10, 5, 2.5];
    let perSide = Math.max(0, (totalWeight - bar) / 2);
    const loaded: number[] = [];
    for (const d of denoms) {
      while (perSide + 1e-6 >= d && loaded.length < 8) {
        loaded.push(d);
        perSide -= d;
      }
    }
    const achieved = bar + loaded.reduce((a, b) => a + b, 0) * 2;
    return { bar, loaded, achieved: Number(achieved.toFixed(2)) };
  }, [unit, totalWeight]);

  const presets = unit === "kg" ? [60, 100, 140, 180] : [135, 225, 315, 405];

  return (
    <div className="rounded-2xl border border-white/10 bg-[#11151B] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
            Zero Mental Math
          </p>
          <h3 className="text-base font-bold text-white">Plate &amp; Bar-Loader</h3>
        </div>
        <div className="flex items-center gap-1.5">
          {(["kg", "lb"] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => {
                setUnit(u);
                setTotalWeight(u === "kg" ? 100 : 225);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs font-bold uppercase cursor-pointer ${
                unit === u
                  ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200"
                  : "border-white/10 bg-[#090b0e] text-[#9AA4B2]"
              }`}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          step={unit === "kg" ? 2.5 : 5}
          value={totalWeight}
          onChange={(e) => setTotalWeight(Number(e.target.value) || 0)}
          className="w-28 rounded-xl border border-white/15 bg-[#090b0e] px-3 py-2 text-sm font-bold text-white tabular-nums-ui"
        />
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setTotalWeight(p)}
            className="rounded-lg border border-white/10 bg-[#090b0e] px-2.5 py-1.5 text-xs font-semibold text-[#C6CED8] hover:border-emerald-400/50 cursor-pointer tabular-nums-ui"
          >
            {p} {unit}
          </button>
        ))}
      </div>

      {/* Sleeve Visual */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-white/10 bg-[#090b0e] px-4 py-4">
        <div className="h-4 w-10 shrink-0 rounded-l bg-slate-500" />
        <div className="h-7 w-2 shrink-0 rounded bg-slate-300" />
        {plates.loaded.length === 0 ? (
          <span className="px-2 text-xs text-[#9AA4B2]">Empty bar ({plates.bar} {unit})</span>
        ) : (
          plates.loaded.map((plate, idx) => (
            <div
              key={`${plate}-${idx}`}
              className={`flex shrink-0 items-center justify-center rounded border text-[10px] font-extrabold tabular-nums-ui ${
                plate >= 20 || plate >= 45
                  ? "h-16 w-5 border-emerald-300/60 bg-emerald-500/30 text-emerald-100"
                  : plate >= 10 || plate >= 25
                  ? "h-14 w-4 border-amber-300/60 bg-amber-500/25 text-amber-100"
                  : "h-11 w-3.5 border-white/30 bg-white/15 text-white"
              }`}
              title={`${plate} ${unit}`}
            >
              {plate}
            </div>
          ))
        )}
        <div className="h-3 flex-1 min-w-[24px] rounded-r bg-slate-600" />
      </div>

      <p className="text-xs text-[#9AA4B2] tabular-nums-ui">
        Per side:{" "}
        <span className="text-emerald-300 font-semibold">
          {plates.loaded.length ? plates.loaded.join(" + ") + ` ${unit}` : "None"}
        </span>{" "}
        · Loaded total: <span className="text-white font-semibold">{plates.achieved} {unit}</span>
      </p>
    </div>
  );
}
