"use client";

import { useCallback, useState } from "react";
import { INPUT, LoadError } from "@/components/ui";
import { deleteTemplate, listTemplates, type SavedPlan, type TemplateKind } from "@/lib/templates";
import { useLoad } from "@/lib/useLoad";

/** Plans a coach keeps to give to other clients. One quiet line until it's opened. */
export default function SavedPlans<K extends TemplateKind>({ kind, warning, onSave, onUse }: {
  kind: K;
  /** What using one replaces, asked before it happens. */
  warning: string;
  /** Null when there's nothing worth saving yet. */
  onSave: ((name: string) => Promise<void>) | null;
  onUse: (plan: SavedPlan<K>) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="cursor-pointer self-center py-2 text-sm font-medium text-muted hover:text-fg">
        My saved {kind} plans
      </button>
    );
  }
  return <List kind={kind} warning={warning} onSave={onSave} onUse={onUse} onClose={() => setOpen(false)} />;
}

function List<K extends TemplateKind>({ kind, warning, onSave, onUse, onClose }: Parameters<typeof SavedPlans<K>>[0] & { onClose: () => void }) {
  const load = useCallback(() => listTemplates(kind), [kind]);
  const { data, error, reload } = useLoad(load);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  async function run(id: string, work: () => Promise<string>) {
    setBusy(id);
    setNote("");
    try {
      setNote(await work());
    } catch (e) {
      setNote(e instanceof Error ? e.message : "That didn't work.");
    }
    setBusy("");
  }

  return (
    <section aria-label={`Saved ${kind} plans`}>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-base font-semibold">My saved {kind} plans</h2>
        <button type="button" onClick={onClose} className="cursor-pointer py-1 text-sm text-muted hover:text-fg">Close</button>
      </div>
      {!data ? (
        error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>
      ) : (
        <div className="rounded-2xl bg-panel">
          {data.length > 0 && (
            <ul className="divide-y divide-line border-b border-line">
              {data.map((plan) => (
                <li key={plan.id} className="flex items-center gap-1 py-2 pl-5 pr-1">
                  <span className="min-w-0 flex-1 break-words font-medium">{plan.name}</span>
                  <button
                    type="button" aria-label={`Use ${plan.name}`} disabled={Boolean(busy)}
                    onClick={() => window.confirm(warning) && void run(plan.id, async () => ((await onUse(plan)) ? `${plan.name} is in.` : "Couldn't use that plan. Try again."))}
                    className="shrink-0 cursor-pointer rounded-xl bg-field px-4 py-2.5 text-sm font-semibold hover:bg-white/10 disabled:opacity-40"
                  >
                    {busy === plan.id ? "Adding..." : "Use"}
                  </button>
                  <button
                    type="button" aria-label={`Delete ${plan.name}`} disabled={Boolean(busy)}
                    onClick={() => window.confirm(`Delete "${plan.name}" from your saved plans? Clients who already have it keep it.`) && void run(plan.id, async () => {
                      await deleteTemplate(plan.id);
                      await reload();
                      return "Deleted.";
                    })}
                    className="h-11 w-11 shrink-0 cursor-pointer text-lg text-muted hover:text-rose-300"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          {onSave ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) void run("save", async () => {
                  await onSave(name.trim());
                  setName("");
                  await reload();
                  return "Saved. You can use it for any client.";
                });
              }}
              className="flex gap-2 p-4"
            >
              <input aria-label="Name for this plan" placeholder="Save this plan as..." maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
              <button type="submit" disabled={!name.trim() || Boolean(busy)} className="shrink-0 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-ink disabled:cursor-default disabled:opacity-40">Save</button>
            </form>
          ) : (
            !data.length && <p className="p-5 text-sm text-muted">Nothing saved yet.</p>
          )}
        </div>
      )}
      {note && <p role="status" className="mt-3 text-sm text-muted">{note}</p>}
    </section>
  );
}
