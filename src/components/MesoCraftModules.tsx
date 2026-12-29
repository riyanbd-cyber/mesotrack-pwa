"use client";

import { useEffect, useState } from "react";

type RhythmMode = "standard" | "ramadan" | "eid" | "travel";
type GuardrailKey = "window" | "carbNote" | "hydrationNote";

type GuardrailDeepDive = {
  title: string;
  eyebrow: string;
  summary: string;
  points: string[];
  takeaway: string;
};

const RHYTHM_KEY = "mesotrack_rhythm_mode_v1";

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
    <div className="rounded-2xl border border-line bg-panel p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-fg">
            Ramadan, Eid &amp; travel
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
                  ? "border-transparent bg-accent/20 text-accent"
                  : "border-line bg-field text-muted hover:text-fg"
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
          className="group rounded-xl border border-line bg-field p-3 text-left transition hover:border-white/20 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] uppercase tracking-wider text-muted">Meal Window</p>
            <span className="text-[10px] font-semibold text-fg transition group-hover:text-fg">
              ⓘ
            </span>
          </div>
          <p className="mt-1 font-medium text-fg">{meta.window}</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveRule("carbNote")}
          className="group rounded-xl border border-line bg-field p-3 text-left transition hover:border-white/20 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] uppercase tracking-wider text-muted">Carb &amp; Protein Rule</p>
            <span className="text-[10px] font-semibold text-fg transition group-hover:text-fg">
              ⓘ
            </span>
          </div>
          <p className="mt-1 text-muted">{meta.carbNote}</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveRule("hydrationNote")}
          className="group rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-3 text-left transition hover:border-amber-300/60 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] uppercase tracking-wider text-muted">Hydration Anchor</p>
            <span className="text-[10px] font-semibold text-fg transition group-hover:text-fg">
              ⓘ
            </span>
          </div>
          <p className="mt-1 text-fg">{meta.hydrationNote}</p>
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
            className="w-full max-w-md rounded-t-3xl border border-line bg-panel p-5 pb-7 shadow-2xl sm:rounded-2xl sm:pb-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-field sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <p
                  className={`text-[10px] font-bold uppercase tracking-widest ${
                    activeRule === "hydrationNote" ? "text-fg" : "text-fg"
                  }`}
                >
                  {activeDetail.eyebrow}
                </p>
                <h4 className="mt-1 text-lg font-bold text-fg">{activeDetail.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => setActiveRule(null)}
                aria-label="Close"
                className="rounded-full border border-line bg-field px-2.5 py-1 text-xs font-semibold text-muted transition hover:bg-white/5 hover:text-fg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-muted">{activeDetail.summary}</p>

            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-muted">
              {activeDetail.points.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                      activeRule === "hydrationNote" ? "bg-amber-300" : "bg-accent"
                    }`}
                  />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>

            <div
              className={`mt-4 rounded-xl border p-3 text-xs font-medium ${
                activeRule === "hydrationNote"
                  ? "border-amber-400/25 bg-amber-500/[0.08] text-fg"
                  : "border-transparent bg-accent/[0.08] text-accent"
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
