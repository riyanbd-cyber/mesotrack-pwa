"use client";

import { useCallback, useState } from "react";
import { CARD, Field, INPUT, PRIMARY } from "@/components/ui";
import { EXPERIENCE, PLACE, getAnswers, saveAnswers, type ClientAnswers } from "@/lib/clientAnswers";
import { useLoad } from "@/lib/useLoad";

const TEXTS = [
  { key: "injuries", label: "Any injuries or pain? (optional)" },
  { key: "health", label: "Any health conditions or medicine? (optional)" },
  { key: "avoid_foods", label: "Foods you don't eat or are allergic to (optional)" },
] as const;

/** What a new client tells their coach. Opens by itself until it's answered, then stays out of the way. */
export default function StartingQuestions({ linkId, coach }: { linkId: string; coach: string }) {
  const load = useCallback(() => getAnswers(linkId), [linkId]);
  const { data, reload } = useLoad(load);
  const [editing, setEditing] = useState(false);

  // Nothing to show while loading, or when it can't be reached: the rest of the page still works.
  if (data === undefined) return null;
  if (data && !editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="cursor-pointer self-start text-sm font-medium text-muted hover:text-fg">
        Change my starting answers
      </button>
    );
  }
  return (
    <Form
      linkId={linkId} coach={coach} saved={data}
      onSaved={async () => {
        await reload();
        setEditing(false);
      }}
      onCancel={data ? () => setEditing(false) : undefined}
    />
  );
}

function Form({ linkId, coach, saved, onSaved, onCancel }: {
  linkId: string; coach: string; saved: ClientAnswers | null; onSaved: () => Promise<void>; onCancel?: () => void;
}) {
  const [answers, setAnswers] = useState<Partial<ClientAnswers>>(saved ?? {});
  const [status, setStatus] = useState("");
  const set = (patch: Partial<ClientAnswers>) => setAnswers({ ...answers, ...patch });
  const { experience, days, place } = answers;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!experience || !days || !place) return setStatus("Please answer the first three questions.");
    setStatus("saving");
    try {
      await saveAnswers(linkId, {
        experience, days, place,
        injuries: (answers.injuries ?? "").trim(), health: (answers.health ?? "").trim(), avoid_foods: (answers.avoid_foods ?? "").trim(),
      });
      await onSaved();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't save your answers.");
    }
  }

  return (
    <section aria-label="Starting questions" className={CARD}>
      <h2 className="text-base font-semibold">{saved ? "Your starting answers" : "A few quick questions"}</h2>
      <p className="mt-1 text-sm text-muted">So {coach} can plan around you. It&apos;s only shared with {coach}.</p>
      <form onSubmit={submit} className="mt-5 flex flex-col gap-5">
        <Choice label="Training experience" options={Object.entries(EXPERIENCE) as [ClientAnswers["experience"], string][]} value={experience} onChange={(v) => set({ experience: v })} />
        <Choice label="Days a week you can train" options={[1, 2, 3, 4, 5, 6, 7].map((n): [number, string] => [n, String(n)])} value={days} onChange={(v) => set({ days: v })} />
        <Choice label="Where you train" options={Object.entries(PLACE) as [ClientAnswers["place"], string][]} value={place} onChange={(v) => set({ place: v })} />
        {TEXTS.map(({ key, label }) => (
          <Field key={key} label={label}>
            <textarea rows={1} maxLength={500} value={answers[key] ?? ""} onChange={(e) => set({ [key]: e.target.value })} className={`${INPUT} field-sizing-content resize-none`} />
          </Field>
        ))}
        <button type="submit" disabled={status === "saving"} className={PRIMARY}>{status === "saving" ? "Saving..." : saved ? "Save" : `Send to ${coach}`}</button>
        {onCancel && <button type="button" onClick={onCancel} className="cursor-pointer text-sm text-muted hover:text-fg">Cancel</button>}
        {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
      </form>
    </section>
  );
}

function Choice<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: [T, string][]; value: T | undefined; onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-xs text-muted">{label}</p>
      <div className={options.length === 7 ? "grid grid-cols-7 gap-1.5" : "flex flex-wrap gap-1.5"}>
        {options.map(([id, text]) => (
          <button
            key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}
            className={`cursor-pointer rounded-full py-2.5 ${options.length === 7 ? "" : "px-3"} text-sm font-medium ${id === value ? "bg-accent text-ink" : "bg-field hover:bg-white/10"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
