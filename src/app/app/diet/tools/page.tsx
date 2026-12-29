"use client";

import { useState } from "react";
import Link from "next/link";
import { RhythmAdaptationCard } from "@/components/MesoCraftModules";

const PROTEIN = [
  ["Chicken breast (raw)", "~23g"],
  ["Rui, pangash or tilapia", "~18–20g"],
  ["Whole eggs (2 large)", "~12.6g"],
  ["Thick dal (cooked)", "~7–9g"],
];

export default function DietToolsPage() {
  const [oilTbsp, setOilTbsp] = useState(1);

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <Link href="/app/diet" className="text-sm text-muted hover:text-fg">‹ Diet</Link>
      <h1 className="mb-6 mt-2 text-2xl font-bold tracking-tight">Diet tools</h1>

      <div className="flex flex-col gap-4">
        <section className="rounded-2xl bg-panel p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold">Cooking oil</h2>
            <span className="text-base font-semibold tabular-nums-ui">+{oilTbsp * 120} kcal</span>
          </div>
          <label className="mt-3 block text-sm text-muted">
            {oilTbsp} tbsp
            <input
              type="range"
              min={0}
              max={6}
              value={oilTbsp}
              onChange={(e) => setOilTbsp(Number(e.target.value))}
              className="mt-2 w-full accent-accent"
            />
          </label>
        </section>

        <section className="rounded-2xl bg-panel p-5">
          <h2 className="text-base font-semibold">Protein per 100g</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {PROTEIN.map(([food, grams]) => (
              <div key={food} className="flex justify-between gap-3">
                <dt className="text-muted">{food}</dt>
                <dd className="tabular-nums-ui">{grams}</dd>
              </div>
            ))}
          </dl>
        </section>

        <RhythmAdaptationCard />
      </div>
    </main>
  );
}
