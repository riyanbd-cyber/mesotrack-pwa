"use client";

import { useState } from "react";
import { PROGRAMS } from "@/data/programs";

/** Ready-made plans. Open by default while the plan is still nearly empty. */
export default function Programs({ isNew, onPick }: { isNew: boolean; onPick: (id: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(isNew);
  const [busy, setBusy] = useState("");

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="cursor-pointer self-center py-2 text-sm font-medium text-muted hover:text-fg">
        Use a ready-made program
      </button>
    );
  }
  return (
    <section aria-label="Ready-made programs">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-base font-semibold">Ready-made programs</h2>
        <button type="button" onClick={() => setOpen(false)} className="cursor-pointer py-1 text-sm text-muted hover:text-fg">Close</button>
      </div>
      <ul className="divide-y divide-line rounded-2xl bg-panel">
        {PROGRAMS.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="font-medium">{p.name}</p>
              <p className="mt-0.5 text-xs text-muted">{p.level}</p>
              <p className="mt-1 text-sm text-muted">{p.text}</p>
            </div>
            <button
              type="button"
              aria-label={`Use ${p.name}`}
              disabled={Boolean(busy)}
              onClick={async () => {
                if (!window.confirm(`Use "${p.name}"? It replaces every exercise in the current weekly plan. Finished workouts are kept.`)) return;
                setBusy(p.id);
                const ok = await onPick(p.id);
                setBusy("");
                if (ok) setOpen(false);
              }}
              className="shrink-0 cursor-pointer rounded-xl bg-field px-4 py-2.5 text-sm font-semibold hover:bg-white/10 disabled:opacity-40"
            >
              {busy === p.id ? "Adding..." : "Use"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
