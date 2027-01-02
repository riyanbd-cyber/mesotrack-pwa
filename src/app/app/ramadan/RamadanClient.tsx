"use client";

import Link from "next/link";
import DietLoadState from "@/components/DietLoadState";
import RamadanEvening from "@/components/ramadan/RamadanEvening";
import RamadanHero from "@/components/ramadan/RamadanHero";
import { CARD, Field, INPUT, PRIMARY } from "@/components/ui";
import { TIMES_SOURCE } from "@/data/ramadanTimes";
import { getDietValue, setDietValue, useDietStore } from "@/lib/dietStore";
import { DEFAULT_RAMADAN, DISTRICTS, START_DATES, clock, dateOf, dayNumber, fastDates, ramadanView, type RamadanSettings } from "@/lib/ramadan";
import { useNow } from "@/lib/useNow";

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value: T; onChange: (id: T) => void }) {
  return (
    <div className="flex flex-col gap-1.5 text-xs text-muted">
      <span>{label}</span>
      <div role="group" aria-label={label} className="grid grid-cols-2 rounded-xl bg-field p-1">
        {options.map((o) => (
          <button
            key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}
            className={`cursor-pointer rounded-lg py-2 text-sm font-medium ${o.id === value ? "bg-accent text-ink" : "text-muted hover:text-fg"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function RamadanClient() {
  const { phase, data } = useDietStore();
  const now = useNow();
  if (phase !== "ready") {
    return (
      <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="mb-4 text-2xl font-bold tracking-tight">Ramadan</h1>
        <DietLoadState phase={phase} />
      </main>
    );
  }
  const settings: RamadanSettings = { ...DEFAULT_RAMADAN, ...getDietValue(data, "ramadan") };
  const save = (patch: Partial<RamadanSettings>) => setDietValue("ramadan", { ...settings, ...patch });
  const view = ramadanView(settings, now);
  const dates = fastDates(settings);
  const today = dayNumber(now);

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <Link href="/app/today" className="text-sm text-muted hover:text-fg">‹ Today</Link>
      <h1 className="mb-4 mt-2 text-2xl font-bold tracking-tight">Ramadan</h1>
      <div className="flex flex-col gap-4">
        <RamadanHero settings={settings} />

        {!settings.on && view.phase !== "over" && (
          <section className={CARD}>
            <h2 className="text-lg font-bold tracking-tight">Keep your progress while you fast</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Your meals become sehri, iftar and dinner, with the same daily calories and protein. Today shows the time left to iftar, when to train and how much water to drink.
            </p>
            <button type="button" onClick={() => save({ on: true, eid: false })} className={`${PRIMARY} mt-4 w-full`}>Turn on Ramadan mode</button>
          </section>
        )}

        {settings.eid && (
          <button type="button" onClick={() => save({ eid: false })} className="cursor-pointer self-center py-1 text-sm font-medium text-muted hover:text-fg">Not Eid yet? Go back to fasting</button>
        )}

        <section aria-label="Settings" className={`${CARD} flex flex-col gap-4`}>
          <Field label="Your district">
            <select value={settings.district} onChange={(e) => save({ district: e.target.value })} className={INPUT}>
              {DISTRICTS.map((d) => <option key={d.name} value={d.name}>{d.name} · {d.bangla}</option>)}
            </select>
          </Field>
          <Choice
            label="When do you train?" value={settings.train} onChange={(train) => save({ train })}
            options={[{ id: "iftar", label: "After iftar" }, { id: "taraweeh", label: "After Taraweeh" }]}
          />
          <Choice
            label="First fast" value={settings.start} onChange={(start) => save({ start })}
            options={START_DATES.map((id) => ({ id, label: dateOf(Date.parse(id) / 86_400_000) }))}
          />
          <p className="-mt-2 text-xs leading-relaxed text-muted">9 February is expected. If the moon is seen a day early, pick 8 February.</p>
        </section>

        {view.phase === "before" && (
          <RamadanEvening
            settings={settings} evening={dates[0].day} now={now} data={data}
            workout={{ title: "Workout", done: false }} title="What an evening looks like"
          />
        )}

        <section aria-label="Timetable" className={CARD}>
          <h2 className="text-base font-semibold">Sehri and iftar in {settings.district}</h2>
          <table className="mt-3 w-full text-sm tabular-nums-ui">
            <thead className="text-xs text-muted">
              <tr>
                <th scope="col" className="w-9 py-2 text-left font-normal">Fast</th>
                <th scope="col" className="py-2 text-left font-normal">Date</th>
                <th scope="col" className="py-2 text-right font-normal">Sehri ends</th>
                <th scope="col" className="py-2 text-right font-normal">Iftar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-t border-line">
              {dates.map((d) => (
                <tr key={d.fast} aria-current={d.day === today ? "date" : undefined} className={d.day === today ? "font-semibold text-accent" : d.day < today ? "text-muted" : ""}>
                  <td className="py-2.5">{d.fast}</td>
                  <td className="py-2.5">{dateOf(d.day)}</td>
                  <td className="py-2.5 text-right">{clock(d.sehri)}</td>
                  <td className="py-2.5 text-right">{clock(d.iftar)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            Times from the <a href={TIMES_SOURCE} target="_blank" rel="noopener noreferrer" className="font-medium text-fg">Islamic Foundation Bangladesh</a>, revised timetable for 1448. The last day depends on the moon.
            {settings.start === START_DATES[0] && " 8 February isn't in it, so we show the next day's times."}
          </p>
        </section>

        <p className="px-1 text-xs leading-relaxed text-muted">
          If you&apos;re pregnant, have diabetes or take regular medicine, ask your doctor before you fast. Stop training if you feel dizzy or faint.
        </p>
        {settings.on && (
          <button type="button" onClick={() => save({ on: false })} className="cursor-pointer self-center py-2 text-sm font-medium text-muted hover:text-fg">Turn off Ramadan mode</button>
        )}
      </div>
    </main>
  );
}
