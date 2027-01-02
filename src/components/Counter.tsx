"use client";

import { useState } from "react";

const ROUND = "h-11 w-11 shrink-0 cursor-pointer rounded-full bg-field text-xl font-medium hover:bg-fg/10";

/** − number +, where the number can be typed too. */
export default function Counter({ label, value, onLess, onMore, onType }: { label: string; value: number; onLess: () => void; onMore: () => void; onType: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" aria-label={`Less: ${label}`} onClick={() => { setText(null); onLess(); }} className={ROUND}>−</button>
      <input
        type="number" inputMode="decimal" min={0} step="any" aria-label={label}
        value={text ?? value}
        onFocus={(e) => e.target.select()}
        onBlur={() => setText(null)}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value !== "" && Number.isFinite(Number(e.target.value))) onType(Number(e.target.value));
        }}
        className="h-11 w-14 rounded-lg bg-transparent text-center text-base font-semibold text-fg outline-none [appearance:textfield] focus:bg-field tabular-nums-ui [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" aria-label={`More: ${label}`} onClick={() => { setText(null); onMore(); }} className={ROUND}>+</button>
    </div>
  );
}
