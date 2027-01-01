"use client";

import { useSyncExternalStore } from "react";
import { onThemeChange, readChoice, setThemeChoice, type ThemeChoice } from "@/lib/theme";

const OPTIONS: { id: ThemeChoice; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "auto", label: "Auto" },
];

export default function ThemePicker({ className = "" }: { className?: string }) {
  const choice = useSyncExternalStore(onThemeChange, readChoice, () => null);
  return (
    <section aria-label="Appearance" className={`flex items-center justify-between gap-4 rounded-2xl bg-panel px-5 py-4 ${className}`}>
      <span>
        <span className="block text-sm font-medium">Appearance</span>
        <span className="mt-0.5 block text-xs text-muted">{choice === "auto" ? "Same as device" : "On this device"}</span>
      </span>
      <div role="group" aria-label="Appearance" className="flex shrink-0 rounded-full bg-field p-1">
        {OPTIONS.map(({ id, label }) => (
          <button
            key={id} type="button" aria-pressed={choice === id} onClick={() => setThemeChoice(id)}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-medium ${choice === id ? "bg-accent text-ink" : "text-muted hover:text-fg"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
