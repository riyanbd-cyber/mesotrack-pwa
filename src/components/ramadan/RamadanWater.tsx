"use client";

import { CARD, SECONDARY } from "@/components/ui";
import { setDietValue } from "@/lib/dietStore";
import { glassesFor, type RamadanSettings } from "@/lib/ramadan";

/** Water between iftar and sehri, a glass at a time. */
export default function RamadanWater({ settings, evening, litres }: { settings: RamadanSettings; evening: number; litres: number }) {
  const goal = glassesFor(litres);
  const drunk = settings.water?.night === evening ? settings.water.glasses : 0;
  const set = (glasses: number) => setDietValue("ramadan", { ...settings, water: { night: evening, glasses } });
  const parts = [
    { label: "at iftar", from: 0, count: 2 },
    { label: "in the evening", from: 2, count: goal - 4 },
    { label: "at sehri", from: goal - 2, count: 2 },
  ];
  return (
    <section aria-label="Water" className={CARD}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-base font-semibold">Water</h2>
        <p role="status" className="text-sm text-muted tabular-nums-ui">{drunk >= goal ? `All ${goal} glasses ✓` : `${drunk} of ${goal} glasses`}</p>
      </div>
      <div aria-hidden="true" className="mt-4 grid gap-3.5" style={{ gridTemplateColumns: parts.map((p) => `minmax(3.75rem, ${p.count}fr)`).join(" ") }}>
        {parts.map((p) => (
          <div key={p.label} className="min-w-0 text-xs text-muted">
            <div className="mb-2 flex gap-1">
              {Array.from({ length: p.count }, (_, i) => (
                <span key={i} className={`h-8 flex-1 rounded-b-lg rounded-t-[3px] transition-colors duration-300 ${p.from + i < drunk ? "bg-accent" : "bg-field"}`} />
              ))}
            </div>
            {p.count} {p.label}
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => set(drunk + 1)} disabled={drunk >= 20} className={`${SECONDARY} flex-1`}>I drank a glass</button>
        {drunk > 0 && <button type="button" onClick={() => set(drunk - 1)} className="cursor-pointer px-3 text-sm font-medium text-muted hover:text-fg">Undo</button>}
      </div>
    </section>
  );
}
