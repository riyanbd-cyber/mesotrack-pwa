"use client";

import { useState } from "react";

export type Point = { label: string; value: number };

/** Two to four round numbers that cover the data. */
function scale(values: number[]) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || Math.max(1, max * 0.05);
  const power = 10 ** Math.floor(Math.log10(range / 2));
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => range / s <= 3)!;
  const low = Math.floor(min / step) * step;
  const count = Math.max(1, Math.ceil((max - low) / step - 1e-9));
  return Array.from({ length: count + 1 }, (_, i) => Number((low + i * step).toFixed(4)));
}

/** One line over time. Point, touch or use the arrow keys to read any value. */
export default function LineChart({ title, points, unit }: { title: string; points: Point[]; unit: string }) {
  const [active, setActive] = useState<number | null>(null);
  const ticks = scale(points.map((p) => p.value));
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const last = points.length - 1;
  const x = (i: number) => (last ? (i / last) * 100 : 50);
  const y = (value: number) => 100 - ((value - low) / (high - low)) * 100;
  const index = Math.min(active ?? last, last);
  const shown = points[index];
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");

  function pick(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(last, Math.round(((e.clientX - box.left) / box.width) * last))));
  }

  return (
    <figure>
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className="text-sm text-muted">{title}</span>
        <span className="text-right text-xs text-muted">{shown.label}</span>
      </figcaption>
      <p className="mt-1 text-3xl font-bold tracking-tight">
        {shown.value.toLocaleString()} <span className="text-base font-normal text-muted">{unit}</span>
      </p>
      <div className="mt-5 grid grid-cols-[auto_1fr] gap-3">
        <div aria-hidden="true" className="relative h-36 w-9 text-right text-[11px] text-muted tabular-nums-ui">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(t)}%` }}>{t.toLocaleString()}</span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={index}
          aria-valuetext={`${shown.label}: ${shown.value} ${unit}`}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            const move = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
            if (!move) return;
            e.preventDefault();
            setActive(Math.max(0, Math.min(last, index + move)));
          }}
          className="relative mr-2 h-36 touch-pan-y"
        >
          {ticks.map((t) => (
            <span key={t} className="absolute inset-x-0 h-px bg-line" style={{ top: `${y(t)}%` }} />
          ))}
          {active !== null && <span className="absolute inset-y-0 w-px bg-white/30" style={{ left: `${x(index)}%` }} />}
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <polyline
              points={line} fill="none" stroke="var(--color-accent)" strokeWidth="2"
              strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-panel"
            style={{ left: `${x(index)}%`, top: `${y(shown.value)}%` }}
          />
        </div>
        <span />
        <div aria-hidden="true" className="mr-2 flex justify-between text-[11px] text-muted">
          <span>{points[0].label}</span>
          {last > 0 && <span>{points[last].label}</span>}
        </div>
      </div>
    </figure>
  );
}
