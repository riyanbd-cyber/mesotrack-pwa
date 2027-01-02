import type { ReactNode } from "react";

type Mode = "day" | "dusk" | "night";
const SKY: Record<Mode, string> = {
  day: "linear-gradient(#561a2c, #83344a 55%, #a9596a)",
  dusk: "linear-gradient(#2b101b, #5c2937 45%, #9c5038 78%, #d18a47)",
  night: "linear-gradient(#0d0709, #2a1019 55%, #471a2a)",
};
const LAND: Record<Mode, [back: string, front: string]> = {
  day: ["#6a263a80", "#360f1b"],
  dusk: ["#4f2a2d", "#1c0c12"],
  night: ["#33131f", "#11070a"],
};
const STARS = [
  [36, 52, 1.2], [84, 104, 0.9], [122, 38, 1.4], [158, 92, 0.8], [196, 58, 1], [248, 30, 1.2], [318, 48, 0.9], [392, 34, 1.3],
  [438, 70, 0.9], [486, 46, 1.2], [522, 110, 0.9], [566, 60, 1.4], [608, 96, 1], [176, 150, 0.8], [470, 140, 0.9], [60, 160, 1],
];

/** The path from one end of the sky to the other. `t` goes from 0 to 1. */
const along = (t: number) => [170 + 300 * t, 212 - 136 * Math.sin(Math.PI * t)] as const;
const line = (to: number) =>
  Array.from({ length: 41 }, (_, i) => along((to * i) / 40).map((n) => n.toFixed(1)).join(" ")).join("L");

/** The lit part of the moon on a night of the lunar month: a thin crescent at first, full halfway. */
function moon(night: number, r: number) {
  const part = Math.min(29, Math.max(1.6, night)) / 29.5;
  const growing = part < 0.5;
  const p = growing ? part : 1 - part;
  const rx = Math.abs(Math.cos(2 * Math.PI * p)) * r;
  return { d: `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${p < 0.25 ? 0 : 1} 0 ${-r}Z`, flip: !growing };
}

/** The sun on its way to iftar, or the moon on its way to sehri, over a mosque at the edge of town. */
export default function RamadanSky({ mode, progress, night, left, right, children }: {
  mode: Mode;
  progress: number;
  /** Night of Ramadan, for the shape of the moon. */
  night: number;
  left: string;
  right?: string;
  children: ReactNode;
}) {
  const t = Math.min(1, Math.max(0, progress));
  const [x, y] = along(t);
  const dark = mode === "night";
  const shape = moon(night, 13);
  return (
    <section aria-label="Ramadan" data-theme="dark" className="relative h-[300px] overflow-hidden rounded-3xl text-fg" style={{ background: SKY[mode] }}>
      <svg aria-hidden="true" viewBox="0 0 640 300" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="ramadan-glow">
            <stop offset="0" stopColor={dark ? "#f9e6ea" : "#f7c65a"} stopOpacity={dark ? 0.28 : 0.55} />
            <stop offset="1" stopColor={dark ? "#f9e6ea" : "#f7c65a"} stopOpacity="0" />
          </radialGradient>
        </defs>
        {mode !== "day" && STARS.map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill="#f8f2f2" opacity={dark ? 0.75 : 0.3} className={i % 3 ? "" : "twinkle"} style={{ animationDelay: `${i * 300}ms` }} />
        ))}
        <path d={`M${line(1)}`} fill="none" stroke="#f8f2f2" strokeOpacity="0.2" strokeWidth="3" strokeLinecap="round" />
        {t > 0.005 && <path d={`M${line(t)}`} fill="none" stroke={dark ? "#e893a5" : "#f2c14e"} strokeWidth="3" strokeLinecap="round" />}
        <circle cx={x} cy={y} r="44" fill="url(#ramadan-glow)" />
        {dark ? (
          <g transform={`translate(${x} ${y})`}>
            <circle r="13" fill="#4d2431" />
            <path d={shape.d} fill="#f4f1df" transform={shape.flip ? "scale(-1 1)" : undefined} />
          </g>
        ) : (
          <circle cx={x} cy={y} r="12" fill="#f7c65a" />
        )}
        <path
          fill={LAND[mode][0]}
          d="M0 300V262h34v-10h28v16h30v-24h22v14h36v-20h24v28h40v-14h30v10h210v-16h34v-14h26v22h30v-12h34v20h28v-16h34v46Z"
        />
        {/* The mosque. */}
        <path
          fill={LAND[mode][1]}
          d="M0 300V282H226V276H254V240h-3v-4h3l4-12 4 12h3v4h-3V268H272V262H284V259C276 242 302 236 319 222V214h2V222C338 236 364 242 356 259V262H368V268H378V240h-3v-4h3l4-12 4 12h3v4h-3V276H414V282H640V300Z"
        />
        {mode !== "day" && [296, 314, 332].map((wx) => (
          <path key={wx} d={`M${wx} 292v-9q4 -8 8 0v9Z`} fill="#f2c14e" opacity="0.85" />
        ))}
      </svg>
      <div className="absolute inset-x-5 top-4 flex justify-between gap-4 text-[13px] text-fg/85">
        <span className="font-semibold text-fg">{left}</span>
        <span className="text-right tabular-nums-ui">{right}</span>
      </div>
      <div className="absolute inset-x-5 top-[128px] text-center">{children}</div>
    </section>
  );
}
