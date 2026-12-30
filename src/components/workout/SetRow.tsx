"use client";

import { useState } from "react";
import SwipeToDelete from "@/components/workout/SwipeToDelete";
import {
  SET_TYPES,
  beatsLast,
  setType,
  suggestDropLoad,
  suggestSet,
  type PrescribedSet,
  type PrevSet,
  type SetLog,
  type SetType,
  type SubSet,
} from "@/lib/workoutLog";

export const SET_GRID = "grid grid-cols-[2.5rem_1fr_1fr_3.5rem_2.75rem] items-center gap-2";
const INPUT =
  "w-full min-w-0 rounded-lg bg-field px-2 py-2.5 text-center text-base font-semibold text-fg outline-none placeholder:font-normal placeholder:text-muted/60 focus:ring-1 focus:ring-accent disabled:opacity-60 tabular-nums-ui";
const MAX_SUBS = 10;

export default function SetRow({
  set,
  log,
  prev,
  nudge = false,
  onLog,
  onDone,
  onUpdateSet,
  onDelete,
}: {
  set: PrescribedSet;
  log: SetLog;
  prev?: PrevSet;
  /** Slides a little by itself, to show that it can be swiped. */
  nudge?: boolean;
  onLog: (patch: Partial<SetLog>) => void;
  onDone: () => void;
  onUpdateSet: (patch: Partial<PrescribedSet>) => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const type = setType(set);
  const meta = SET_TYPES.find((t) => t.id === type) ?? SET_TYPES[0];
  const locked = Boolean(log.savedAt);
  const aim = suggestSet(set, prev);
  const n = set.set_number;

  function toggleDone() {
    if (log.done) return onLog({ done: false });
    // Blank boxes take the grey suggestion shown in them.
    onLog({
      done: true,
      load: log.load || aim.load || "0",
      reps: log.reps || aim.reps,
      rir: log.rir || aim.rir,
    });
    onDone();
  }

  return (
    <SwipeToDelete nudge={nudge} onDelete={onDelete}>
      <div className={SET_GRID}>
        <span className="text-center text-sm font-semibold text-muted tabular-nums-ui">
          {n}
          {meta.short && <span className="ml-0.5 text-accent">{meta.short}</span>}
        </span>
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="0.5"
          aria-label={`Set ${n} weight in kg`}
          disabled={locked}
          value={log.load}
          placeholder={aim.load || "kg"}
          onChange={(e) => onLog({ load: e.target.value })}
          className={INPUT}
        />
        <input
          type="number"
          inputMode="numeric"
          min={0}
          aria-label={`Set ${n} reps done`}
          disabled={locked}
          value={log.reps}
          placeholder={aim.reps}
          onChange={(e) => onLog({ reps: e.target.value })}
          className={INPUT}
        />
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="0.5"
          aria-label={`Set ${n} reps in reserve`}
          disabled={locked}
          value={log.rir}
          placeholder={aim.rir || "–"}
          onChange={(e) => onLog({ rir: e.target.value })}
          className={INPUT}
        />
        <button
          type="button"
          role="checkbox"
          aria-checked={log.done}
          aria-label={`Set ${n} done`}
          disabled={locked}
          onClick={toggleDone}
          className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-base font-bold transition-transform active:scale-90 disabled:cursor-default ${
            log.done ? "bg-accent text-ink" : "bg-field text-muted hover:text-fg"
          }`}
        >
          ✓
        </button>
      </div>

      <div className="flex items-baseline justify-between gap-3 pl-12 pt-1.5 text-xs text-muted tabular-nums-ui">
        <p>
          {type !== "WK" && `${meta.label} · `}
          Aim {set.target_reps_min}–{set.target_reps_max} reps
          {set.target_load ? ` at ${set.target_load}kg` : ""}
          {set.target_rir !== null && ` @ ${set.target_rir} RIR`}
          {prev && ` · Last ${prev.load}kg × ${prev.reps}`}
          {log.done && beatsLast(log, prev) && <span className="font-semibold text-accent"> · Better than last time</span>}
        </p>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`Edit set ${n}`}
          onClick={() => setOpen((v) => !v)}
          className="-my-2 shrink-0 cursor-pointer py-2 pl-3 font-medium hover:text-fg"
        >
          {open ? "Close" : "Edit"}
        </button>
      </div>

      {(type === "D" || type === "M") && (
        <SubSets type={type} log={log} mainLoad={log.load || aim.load} prev={prev} setNumber={n} locked={locked} onChange={(subs) => onLog({ subs })} />
      )}

      {(type === "P" || log.partials) && !open && (
        <PartialsField setNumber={n} log={log} locked={locked} onLog={onLog} />
      )}

      {open && (
        <SetOptions
          set={set}
          type={type}
          onUpdateSet={onUpdateSet}
          onDelete={onDelete}
          partials={<PartialsField setNumber={n} log={log} locked={locked} onLog={onLog} />}
        />
      )}
    </SwipeToDelete>
  );
}

function PartialsField({
  setNumber,
  log,
  locked,
  onLog,
}: {
  setNumber: number;
  log: SetLog;
  locked: boolean;
  onLog: (patch: Partial<SetLog>) => void;
}) {
  return (
    <label className="ml-12 mt-2 flex items-center justify-between gap-3 text-sm text-muted">
      Partial reps after the full reps
      <input
        type="number"
        inputMode="numeric"
        min={0}
        aria-label={`Set ${setNumber} partial reps`}
        disabled={locked}
        value={log.partials}
        placeholder="0"
        onChange={(e) => onLog({ partials: e.target.value })}
        className={`${INPUT} max-w-20`}
      />
    </label>
  );
}

/** Drops (own weight and reps) or myo-rep mini-sets (same weight, reps only) inside one set. */
function SubSets({
  type,
  log,
  mainLoad,
  prev,
  setNumber,
  locked,
  onChange,
}: {
  type: "D" | "M";
  log: SetLog;
  mainLoad: string;
  prev?: PrevSet;
  setNumber: number;
  locked: boolean;
  onChange: (subs: SubSet[]) => void;
}) {
  const isDrop = type === "D";
  const name = isDrop ? "Drop" : "Mini-set";
  const subs: SubSet[] = log.subs.length || locked ? log.subs : [{ load: "", reps: "" }];

  function update(index: number, patch: Partial<SubSet>) {
    onChange(
      subs.map((sub, i) => {
        if (i !== index) return sub;
        const next = { ...sub, ...patch };
        // Typing reps accepts the suggested weight, so a drop is never saved without one.
        if (isDrop && patch.reps && !next.load) next.load = suggestDropLoad(mainLoad, subs, index);
        return next;
      })
    );
  }

  return (
    <div className="ml-5 mt-2 border-l-2 border-accent/40 pl-3">
      <ul className="flex flex-col gap-2">
        {subs.map((sub, i) => (
          <li key={i} className="grid grid-cols-[4.25rem_1fr_1fr_2.75rem] items-center gap-2">
            <span className="text-xs font-medium text-muted">{name} {i + 1}</span>
            {isDrop ? (
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.5"
                aria-label={`Set ${setNumber} drop ${i + 1} weight in kg`}
                disabled={locked}
                value={sub.load}
                placeholder={suggestDropLoad(mainLoad, subs, i) || "kg"}
                onChange={(e) => update(i, { load: e.target.value })}
                className={INPUT}
              />
            ) : (
              <span className="text-center text-xs text-muted">same kg</span>
            )}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              aria-label={`Set ${setNumber} ${name.toLowerCase()} ${i + 1} reps`}
              disabled={locked}
              value={sub.reps}
              placeholder={prev?.subs?.[i] ? String(prev.subs[i].reps) : "reps"}
              onChange={(e) => update(i, { reps: e.target.value })}
              className={INPUT}
            />
            {!locked && subs.length > 1 ? (
              <button
                type="button"
                aria-label={`Remove ${name.toLowerCase()} ${i + 1}`}
                onClick={() => onChange(subs.filter((_, j) => j !== i))}
                className="h-11 cursor-pointer text-lg text-muted hover:text-rose-300"
              >
                ×
              </button>
            ) : (
              <span />
            )}
          </li>
        ))}
      </ul>
      {!locked && subs.length < MAX_SUBS && (
        <button
          type="button"
          onClick={() => onChange([...subs, { load: "", reps: "" }])}
          className="mt-1 cursor-pointer py-2 text-sm font-medium text-accent"
        >
          + Add {name.toLowerCase()}
        </button>
      )}
    </div>
  );
}

function SetOptions({
  set,
  type,
  partials,
  onUpdateSet,
  onDelete,
}: {
  set: PrescribedSet;
  type: SetType;
  partials: React.ReactNode;
  onUpdateSet: (patch: Partial<PrescribedSet>) => void;
  onDelete: () => void;
}) {
  const [min, setMin] = useState(String(set.target_reps_min));
  const [max, setMax] = useState(String(set.target_reps_max));
  const [rir, setRir] = useState(set.target_rir === null ? "" : String(set.target_rir));
  const [load, setLoad] = useState(set.target_load ? String(set.target_load) : "");

  function saveTarget() {
    const lo = Math.min(100, Math.max(1, Math.round(Number(min)) || set.target_reps_min));
    const hi = Math.min(100, Math.max(lo, Math.round(Number(max)) || lo));
    const nextRir = rir === "" ? null : Math.min(10, Math.max(0, Math.round(Number(rir)) || 0));
    setMin(String(lo));
    setMax(String(hi));
    const nextLoad = Math.min(1000, Math.max(0, Number(load) || 0)) || null;
    if (
      lo !== set.target_reps_min || hi !== set.target_reps_max || nextRir !== set.target_rir ||
      nextLoad !== (Number(set.target_load) || null)
    ) {
      onUpdateSet({ target_reps_min: lo, target_reps_max: hi, target_rir: nextRir, target_load: nextLoad });
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-line p-4">
      <div className="flex flex-wrap gap-2">
        {SET_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={t.id === type}
            onClick={() => t.id !== type && onUpdateSet({ set_type: t.id })}
            className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium ${
              t.id === type ? "bg-accent text-ink" : "bg-field text-muted hover:text-fg"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {(
          [
            ["Min reps", min, setMin],
            ["Max reps", max, setMax],
            ["RIR", rir, setRir],
            ["Kg", load, setLoad],
          ] as const
        ).map(([label, value, change]) => (
          <label key={label} className="flex flex-col gap-1.5 text-xs text-muted">
            {label}
            <input
              type="number"
              inputMode={label === "Kg" ? "decimal" : "numeric"}
              min={0}
              placeholder={label === "Kg" ? "Auto" : undefined}
              value={value}
              onChange={(e) => change(e.target.value)}
              onBlur={saveTarget}
              className={INPUT}
            />
          </label>
        ))}
      </div>
      <div className="-ml-12 mt-2">{partials}</div>
      <button type="button" onClick={onDelete} className="mt-3 cursor-pointer py-1 text-sm font-medium text-rose-300">
        Delete set
      </button>
    </div>
  );
}
