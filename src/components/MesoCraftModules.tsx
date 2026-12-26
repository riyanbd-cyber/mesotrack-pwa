"use client";

import { useEffect, useMemo, useState } from "react";

export type RhythmMode = "standard" | "ramadan" | "eid" | "travel";
type GuardrailKey = "window" | "carbNote" | "hydrationNote";

type GuardrailDeepDive = {
  title: string;
  eyebrow: string;
  summary: string;
  points: string[];
  takeaway: string;
};

const CALM_KEY = "mesotrack_calm_mode_v1";
const RHYTHM_KEY = "mesotrack_rhythm_mode_v1";
const MUSCLE_KEY = "mesotrack_muscle_focus_v1";

const GUARDRAIL_DEEP_DIVE: Record<
  RhythmMode,
  Record<GuardrailKey, GuardrailDeepDive>
> = {
  standard: {
    window: {
      eyebrow: "Standard · Meal Window",
      title: "Pace food around the lift",
      summary:
        "Structure meals so energy peaks when you train and digestion stays light while you sleep.",
      points: [
        "Pre-lift: Moderate carbs + lean protein 1.5–2.5h before training so you lift strong without feeling heavy.",
        "Intra / Post-lift: Electrolytes during hard sets, followed by your biggest protein + rice/carb meal to refill glycogen.",
        "Night cap: Keep the final meal easy to digest so sleep quality stays high.",
      ],
      takeaway: "Don’t train completely flat—anchor your biggest meals around the gym.",
    },
    carbNote: {
      eyebrow: "Standard · Carb & Protein Rule",
      title: "Front-load carbs where they work",
      summary:
        "Putting 55–65% of your daily carbs around training improves pump, strength, and recovery without changing total calories.",
      points: [
        "Pre-workout rice, oats, or brown bread tops up muscle glycogen before heavy sets.",
        "Post-workout carbs + lean protein (chicken, eggs, fish) speed up recovery for the next session.",
        "Keep protein evenly spaced across the day to hit your daily target reliably.",
      ],
      takeaway: "Same daily calories, better gym performance simply by shifting carb timing.",
    },
    hydrationNote: {
      eyebrow: "Standard · Hydration Anchor",
      title: "Water alone isn’t enough in heat",
      summary:
        "In Dhaka humidity, heavy sweat drains sodium along with water—causing flat pumps, cramps, and headaches.",
      points: [
        "Aim for 3.5–4.5L steady water across the day rather than chugging a liter right before the gym.",
        "Add one ORS/saline packet on high-sweat leg days, back days, or hot afternoons.",
        "Pale-yellow urine is the simplest daily check that you’re properly hydrated.",
      ],
      takeaway: "Consistent fluids + sodium keep strength and muscle fullness locked in.",
    },
  },
  ramadan: {
    window: {
      eyebrow: "Ramadan · Meal Window",
      title: "Split Iftar so you can train heavy",
      summary:
        "Trying to cram a full day’s food into one sitting at Maghrib kills training performance and causes bloating.",
      points: [
        "Suhoor anchor: Slow-digesting carbs, solid protein, and steady water to hold muscle through the fast.",
        "Iftar split + lift: Break fast lightly (dates, water, light protein/carbs), then train fed instead of stuffed.",
        "Post-Taraweeh refuel: Close out your remaining rice/carbs and protein after lifting to fuel overnight recovery.",
      ],
      takeaway: "Light Iftar to lift strong → main recovery meal after Taraweeh / gym.",
    },
    carbNote: {
      eyebrow: "Ramadan · Carb & Protein Rule",
      title: "Slow fuel at dawn, split fuel at night",
      summary:
        "Pair slow-digesting carbs with protein at Suhoor, then divide evening carbs before and after your workout.",
      points: [
        "Suhoor: Oats, brown bread, lentils, eggs, chicken, or fish digest slower and keep energy steadier.",
        "Before gym: Keep Iftar light so blood stays in your muscles—not your stomach.",
        "After gym: Save your main rice portion for post-workout when your body absorbs carbs best.",
      ],
      takeaway: "Eat slow at Suhoor to survive the fast; split evening carbs around the gym.",
    },
    hydrationNote: {
      eyebrow: "Ramadan · Hydration Anchor",
      title: "Rehydrate slowly, not all at once",
      summary:
        "Chugging water at Iftar or Suhoor just sends you to the bathroom instead of actually rehydrating your muscles.",
      points: [
        "Start Iftar with 1–2 glasses of water + electrolytes/ORS, not a full bottle in 30 seconds.",
        "Sip steadily between Iftar, the gym, Taraweeh, and Suhoor.",
        "Avoid heavy tea/coffee right before bed if it disrupts your short sleep window.",
      ],
      takeaway: "Steady sips + electrolytes between Iftar and Suhoor beat last-minute chugging.",
    },
  },
  eid: {
    window: {
      eyebrow: "Eid · Meal Window",
      title: "Enjoy the feast, protect the day",
      summary:
        "One festive meal doesn’t ruin a physique block—turning the whole day into unmeasured snacking does.",
      points: [
        "Controlled feast: Pick your main Eid meal and actually enjoy it without guilt.",
        "Protein floor: Still hit your lean protein anchor so muscle retention stays protected.",
        "Evening reset: Finish the night lighter with water and lean protein to calm digestion.",
      ],
      takeaway: "Keep your Eid feast to a planned window, then reset calmly at night.",
    },
    carbNote: {
      eyebrow: "Eid · Carb & Protein Rule",
      title: "Measure the plate, not the kitchen",
      summary:
        "You don’t control how family cooks polao, korma, or beef—but you do control how much lands on your plate.",
      points: [
        "Scope your portions on rich gravies, biriyani, and polao instead of going back for blind seconds.",
        "Lock in lean protein first (meat, chicken, eggs) before touching shemai, firni, or sweets.",
        "Treat desserts as a planned extra after your protein target is already covered.",
      ],
      takeaway: "Protein first, modest scoops on rich dishes, sweets last.",
    },
    hydrationNote: {
      eyebrow: "Eid · Hydration Anchor",
      title: "Balance heavy, salty meals with water",
      summary:
        "Rich Eid dishes carry much more sodium than normal prep, which causes temporary water retention and thirst.",
      points: [
        "Drink an extra glass of water alongside every rich meal and dessert.",
        "Add potassium-rich foods (banana, coconut water, vegetables) to help balance sodium.",
        "Expect a temporary scale bump from water/glycogen—don’t panic or starve the next day.",
      ],
      takeaway: "More water + potassium keeps bloating down and energy steady on Eid.",
    },
  },
  travel: {
    window: {
      eyebrow: "Travel · Meal Window",
      title: "Anchor protein, stay flexible on timing",
      summary:
        "Transit and trips break your normal clock—prioritize hitting daily protein over chasing exact meal times.",
      points: [
        "Portable protein: Carry simple backups (boiled eggs, yogurt/milk, nuts, or packed chicken) for long rides.",
        "Flexible dining: Pick the cleanest protein-heavy option at restaurants or hotels without stressing perfection.",
        "Hotel pump: A quick bodyweight or dumbbell session keeps momentum alive until you’re back.",
      ],
      takeaway: "Don’t miss protein just because your schedule moved.",
    },
    carbNote: {
      eyebrow: "Travel · Carb & Protein Rule",
      title: "Build every plate around a clear protein",
      summary:
        "Restaurant and travel food is usually heavy on rice, oil, and bread—so protein has to be ordered intentionally.",
      points: [
        "Order eggs, grilled chicken, fish, or kebab first before adding sides.",
        "Use yogurt or milk as easy high-protein bridges between main meals.",
        "Eyeball rice/bread portions roughly to your hand size when you don’t have a kitchen scale.",
      ],
      takeaway: "Pick the protein first, then eyeball rice or bread to stay on track.",
    },
    hydrationNote: {
      eyebrow: "Travel · Hydration Anchor",
      title: "Transit dehydrates you faster than you think",
      summary:
        "AC cabins, flights, highway buses, and busy schedules make it easy to go hours without drinking water.",
      points: [
        "Keep 1–2 ORS/electrolyte packets in your bag for flights, long drives, or hot sightseeing days.",
        "Drink water consistently before you feel thirsty—especially if you’re walking more than usual.",
        "Watch out for extra caffeine/soft drinks replacing plain water on the road.",
      ],
      takeaway: "Pack electrolytes in your bag so travel doesn’t leave you flat and drained.",
    },
  },
};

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
          ? "border-emerald-500/35 bg-[#0c1412] text-[#34d399]"
          : "border-emerald-500/35 bg-[#050706] text-[#C6CED8]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#34d399]">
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
            className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-[#34d399] hover:bg-emerald-500/20 cursor-pointer"
          >
            {lockedPeace ? "✓ Locked" : "Lock Day in Peace"}
          </button>
          <button
            type="button"
            onClick={onToggle}
            className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
              calm
                ? "border-amber-300/40 bg-amber-500/15 text-[#34d399]"
                : "border-emerald-500/35 bg-[#050706]] text-[#34d399] hover:border-emerald-500/35"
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
  const [activeRule, setActiveRule] = useState<GuardrailKey | null>(null);

  useEffect(() => {
    if (!activeRule) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveRule(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeRule]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RHYTHM_KEY) as RhythmMode | null;
      if (saved && RHYTHM_META[saved]) setMode(saved);
    } catch {}
  }, []);

  function selectMode(next: RhythmMode) {
    setMode(next);
    setActiveRule(null);
    try {
      localStorage.setItem(RHYTHM_KEY, next);
    } catch {}
  }

  const meta = RHYTHM_META[mode];
  const activeDetail = activeRule ? GUARDRAIL_DEEP_DIVE[mode][activeRule] : null;

  return (
    <div className="rounded-2xl border border-emerald-500/35 bg-[#11151B] p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#34d399]">
            Adaptive Schedule Engine
          </p>
          <h3 className="text-base font-bold text-[#34d399]">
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
                  ? "border-emerald-500/35 bg-emerald-500/20 text-[#34d399]"
                  : "border-emerald-500/35 bg-[#090b0e] text-[#9AA4B2] hover:text-[#34d399]"
              }`}
            >
              {RHYTHM_META[key].label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
        <button
          type="button"
          onClick={() => setActiveRule("window")}
          className="group rounded-xl border border-emerald-500/35 bg-[#090b0e] p-3 text-left transition hover:border-emerald-500/35 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] uppercase tracking-wider text-[#9AA4B2]">Meal Window</p>
            <span className="text-[10px] font-semibold text-[#34d399] transition group-hover:text-[#34d399]">
              ⓘ
            </span>
          </div>
          <p className="mt-1 font-medium text-[#34d399]">{meta.window}</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveRule("carbNote")}
          className="group rounded-xl border border-emerald-500/35 bg-[#090b0e] p-3 text-left transition hover:border-emerald-500/35 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] uppercase tracking-wider text-[#9AA4B2]">Carb &amp; Protein Rule</p>
            <span className="text-[10px] font-semibold text-[#34d399] transition group-hover:text-[#34d399]">
              ⓘ
            </span>
          </div>
          <p className="mt-1 text-[#C6CED8]">{meta.carbNote}</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveRule("hydrationNote")}
          className="group rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-3 text-left transition hover:border-amber-300/60 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] uppercase tracking-wider text-[#34d399]">Hydration Anchor</p>
            <span className="text-[10px] font-semibold text-[#34d399] transition group-hover:text-[#34d399]">
              ⓘ
            </span>
          </div>
          <p className="mt-1 text-[#34d399]">{meta.hydrationNote}</p>
        </button>
      </div>

      {activeDetail && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setActiveRule(null)}
          role="dialog"
          aria-modal="true"
          aria-label={activeDetail.title}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-emerald-500/35 bg-[#11151B] p-5 pb-7 shadow-2xl sm:rounded-2xl sm:pb-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#050706] sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <p
                  className={`text-[10px] font-bold uppercase tracking-widest ${
                    activeRule === "hydrationNote" ? "text-[#34d399]" : "text-[#34d399]"
                  }`}
                >
                  {activeDetail.eyebrow}
                </p>
                <h4 className="mt-1 text-lg font-bold text-[#34d399]">{activeDetail.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveRule(null)}
                aria-label="Close"
                className="rounded-full border border-emerald-500/35 bg-[#050706] px-2.5 py-1 text-xs font-semibold text-[#C6CED8] transition hover:bg-[#050706] hover:text-[#34d399] cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-[#C6CED8]">{activeDetail.summary}</p>

            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#D8E0EA]">
              {activeDetail.points.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                      activeRule === "hydrationNote" ? "bg-amber-300" : "bg-[#34d399]"
                    }`}
                  />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <div
              className={`mt-4 rounded-xl border p-3 text-xs font-medium ${
                activeRule === "hydrationNote"
                  ? "border-amber-400/25 bg-amber-500/[0.08] text-[#34d399]"
                  : "border-emerald-500/35 bg-emerald-500/[0.08] text-[#34d399]"
              }`}
            >
              <span className="font-bold">Takeaway:</span> {activeDetail.takeaway}
            </div>
          </div>
        </div>
      )}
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
    <div className="rounded-2xl border border-emerald-500/35 bg-[#11151B] p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#34d399]">
            Expedition Map
          </p>
          <h3 className="text-base font-bold text-[#34d399]">Mesocycle Chapters</h3>
        </div>
        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#34d399] tabular-nums-ui">
          RIR-Earned Badges
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {chapters.map((ch) => (
          <div
            key={ch.weeks}
            className={`rounded-xl border p-3.5 transition ${
              ch.status === "active"
                ? "border-emerald-500/35 bg-emerald-500/12"
                : ch.status === "done"
                ? "border-emerald-500/35 bg-[#090b0e]"
                : "border-emerald-500/35 bg-[#050706]"
            }`}
          >
            <div className="flex items-center justify-between text-[11px] tabular-nums-ui">
              <span className="font-bold text-[#34d399]">{ch.weeks}</span>
              <span className="text-[#9AA4B2]">{ch.rir}</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-[#34d399]">{ch.name}</p>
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
    <div className="rounded-2xl border border-emerald-500/35 bg-[#11151B] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#34d399]">
            Weekly Dosage Telemetry
          </p>
          <h3 className="text-base font-bold text-[#34d399]">Muscle-Map Heat Overlay</h3>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1 text-[#34d399]">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Trained
          </span>
          <span className="inline-flex items-center gap-1 text-[#34d399]">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Lagging
          </span>
          <span className="inline-flex items-center gap-1 text-[#34d399]">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-600" /> Ready
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-center">
        <div className="flex items-center justify-around rounded-xl border border-emerald-500/35 bg-[#090b0e] p-4">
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
            <span className="text-[#34d399] font-semibold">Trained → Lagging → Ready</span>.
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
                    selected === k ? "ring-1 border-emerald-500/35 " : ""
                  }${
                    st === "trained"
                      ? "border-emerald-500/35 bg-emerald-500/15 text-[#34d399]"
                      : st === "lagging"
                      ? "border-amber-400/50 bg-amber-500/15 text-[#34d399]"
                      : "border-emerald-500/35 bg-[#090b0e] text-[#9AA4B2]"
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
    <div className="rounded-2xl border border-emerald-500/35 bg-[#11151B] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#34d399]">
            Zero Mental Math
          </p>
          <h3 className="text-base font-bold text-[#34d399]">Plate &amp; Bar-Loader</h3>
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
                  ? "border-emerald-500/35 bg-emerald-500/20 text-[#34d399]"
                  : "border-emerald-500/35 bg-[#090b0e] text-[#9AA4B2]"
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
          className="w-28 rounded-xl border border-emerald-500/35 bg-[#090b0e] px-3 py-2 text-sm font-bold text-[#34d399] tabular-nums-ui"
        />
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setTotalWeight(p)}
            className="rounded-lg border border-emerald-500/35 bg-[#090b0e] px-2.5 py-1.5 text-xs font-semibold text-[#C6CED8] hover:border-emerald-500/35 cursor-pointer tabular-nums-ui"
          >
            {p} {unit}
          </button>
        ))}
      </div>

      {/* Sleeve Visual */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-emerald-500/35 bg-[#090b0e] px-4 py-4">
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
                  ? "h-16 w-5 border-emerald-500/35 bg-emerald-500/30 text-[#34d399]"
                  : plate >= 10 || plate >= 25
                  ? "h-14 w-4 border-amber-300/60 bg-amber-500/25 text-[#34d399]"
                  : "h-11 w-3.5 border-emerald-500/35 bg-[#050706] text-[#34d399]"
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
        <span className="text-[#34d399] font-semibold">
          {plates.loaded.length ? plates.loaded.join(" + ") + ` ${unit}` : "None"}
        </span>{" "}
        · Loaded total: <span className="text-[#34d399] font-semibold">{plates.achieved} {unit}</span>
      </p>
    </div>
  );
}
