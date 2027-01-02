"use client";

import { useEffect, useState } from "react";
import RamadanSky from "@/components/ramadan/RamadanSky";
import { START_DATES, clock, dateOf, dayNumber, ramadanView, timeLeft, timesOn, type RamadanSettings } from "@/lib/ramadan";

const HALF_HOUR = 30 * 60_000;
const BIG = "text-[40px] font-bold leading-none tracking-tight tabular-nums-ui";

/** The sky with the time left to iftar or to the end of sehri. */
export default function RamadanHero({ settings }: { settings: RamadanSettings }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const view = ramadanView(settings, now);

  if (view.phase === "over") {
    return (
      <RamadanSky mode="night" progress={0.5} night={2} left="Eid">
        <p className="text-[34px] font-bold leading-none tracking-tight">Eid Mubarak</p>
        <p className="mt-2.5 text-sm text-fg/85">From all of us at Meso &amp; Diet</p>
      </RamadanSky>
    );
  }
  if (view.phase === "before") {
    const first = dayNumber(now) + view.days;
    return (
      <RamadanSky mode="night" progress={1 - view.days / 45} night={2} left="Ramadan" right={settings.district}>
        <p className={BIG}>{view.days} {view.days === 1 ? "day" : "days"}</p>
        <p className="mt-2.5 text-sm text-fg/85">{settings.start === START_DATES[1] ? "to the expected first fast," : "to the first fast,"} {dateOf(first)}</p>
      </RamadanSky>
    );
  }

  const { phase, fast, from, to } = view;
  const fasting = phase === "fast";
  const justBroken = !fasting && now - from < HALF_HOUR;
  const dusk = (fasting && to - now < 2 * HALF_HOUR) || justBroken;
  const today = timesOn(settings.district, dayNumber(now));
  return (
    <RamadanSky
      mode={fasting ? (dusk ? "dusk" : "day") : "night"}
      progress={(now - from) / (to - from)}
      night={fast}
      left={`${fast} Ramadan, ${settings.district}`}
      right={fasting ? `Sehri ended ${clock(from)}` : justBroken ? undefined : `Iftar ${now < today.sehri ? "was" : "at"} ${clock(from)}`}
    >
      {justBroken ? (
        <>
          <p className="text-[34px] font-bold leading-none tracking-tight">Time for iftar</p>
          <p className="mt-2.5 text-sm text-fg/85">Start with dates and water</p>
        </>
      ) : (
        <>
          <p role="timer" className={BIG}>{timeLeft(to - now)}</p>
          <p className="mt-2.5 text-sm text-fg/85">{fasting ? `to iftar at ${clock(to)}` : `to the end of sehri at ${clock(to)}`}</p>
        </>
      )}
    </RamadanSky>
  );
}
