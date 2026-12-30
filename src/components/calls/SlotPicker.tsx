"use client";

import { useState } from "react";
import { timeOf, type Slot } from "@/lib/calls";

const LOOK = {
  free: "border-accent/50 bg-accent/10 text-fg hover:bg-accent/20 cursor-pointer",
  mine: "border-accent bg-accent font-semibold text-ink",
  booked: "border-line bg-field text-muted",
  busy: "border-dashed border-line text-muted cursor-pointer",
};

/** Two weeks of times: pick a day, then see what's free and what's booked. */
export default function SlotPicker({ slots, picked, onPick, coach = false }: {
  slots: Slot[];
  picked?: string;
  onPick: (slot: Slot) => void;
  /** The coach may also tap a busy time to open it again. */
  coach?: boolean;
}) {
  const days = new Map<string, Slot[]>();
  for (const slot of slots) {
    const key = new Date(slot.starts_at).toDateString();
    days.set(key, [...(days.get(key) ?? []), slot]);
  }
  const keys = [...days.keys()];
  const [chosen, setChosen] = useState("");
  const day = days.has(chosen) ? chosen : keys.find((k) => days.get(k)!.some((s) => s.state === "free")) ?? keys[0];
  if (!day) return null;
  const words = { free: "Free", mine: "Your call", booked: "Booked", busy: "Busy" };

  return (
    <div>
      <div role="group" aria-label="Day" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
        {keys.map((key) => {
          const date = new Date(key);
          const free = days.get(key)!.filter((s) => s.state === "free").length;
          return (
            <button
              key={key} type="button" aria-pressed={key === day} onClick={() => setChosen(key)}
              className={`flex w-16 shrink-0 cursor-pointer flex-col items-center rounded-xl border py-2 ${key === day ? "border-accent bg-accent/10" : "border-line"}`}
            >
              <span className="text-xs text-muted">{date.toLocaleDateString(undefined, { weekday: "short" })}</span>
              <span className="text-lg font-bold leading-tight">{date.getDate()}</span>
              <span className={`text-[11px] ${free ? "text-accent" : "text-muted"}`}>{free ? `${free} free` : "Full"}</span>
            </button>
          );
        })}
      </div>
      <p className="mb-2 mt-3 text-sm font-medium">
        {new Date(day).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
      </p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {days.get(day)!.map((slot) => {
          const open = slot.state === "free" || (coach && slot.state === "busy");
          const on = slot.starts_at === picked;
          return (
            <button
              key={slot.starts_at} type="button" disabled={!open} aria-pressed={open ? on : undefined} onClick={() => onPick(slot)}
              className={`rounded-xl border px-2 py-2 text-sm ${on ? LOOK.mine : LOOK[slot.state]}`}
            >
              {timeOf(slot.starts_at)}
              <span className="block text-[11px] font-normal opacity-80">{words[slot.state]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
