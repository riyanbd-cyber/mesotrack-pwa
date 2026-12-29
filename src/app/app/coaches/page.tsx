"use client";

import { useState } from "react";
import CoachPageForm from "@/components/coach/CoachPageForm";
import { CARD, Field, INPUT, LoadError, PRIMARY } from "@/components/ui";
import { getUserId, isSiteAdmin, listManagedCoaches, money, saveManagedCoach, type ManagedCoach } from "@/lib/coach";
import { useLoad } from "@/lib/useLoad";

async function load(): Promise<ManagedCoach[] | "not-owner"> {
  return (await getUserId()) && (await isSiteAdmin()) ? listManagedCoaches() : "not-owner";
}

/** For the site owner: add coaches, edit their pages and choose who is in the public list. */
export default function ManageCoachesPage() {
  const { data, error, reload } = useLoad(load);
  const [editing, setEditing] = useState<ManagedCoach | "new" | null>(null);

  if (!data) return <Frame>{error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>}</Frame>;
  if (data === "not-owner") return <Frame><p className="text-sm text-muted">Only the site owner can open this page.</p></Frame>;

  if (editing) {
    return (
      <Frame>
        <button type="button" onClick={() => setEditing(null)} className="mb-4 cursor-pointer text-sm text-muted hover:text-fg">‹ All coaches</button>
        <CoachEditor
          coach={editing === "new" ? undefined : editing}
          taken={data.map((c) => c.email.toLowerCase())}
          onSaved={async () => {
            await reload();
            setEditing(null);
          }}
        />
      </Frame>
    );
  }
  return (
    <Frame>
      <p className="mb-6 text-sm text-muted">Coaches marked public show up for everyone under Coach.</p>
      {data.length === 0 ? (
        <p className="mb-6 text-sm">No coaches yet. Add your first one below.</p>
      ) : (
        <ul className="mb-6 divide-y divide-line rounded-2xl bg-panel">
          {data.map((c) => (
            <li key={c.user_id}>
              <button type="button" onClick={() => setEditing(c)} className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {c.email} · {Number(c.clients)} {Number(c.clients) === 1 ? "client" : "clients"} · {money(c.monthly_fee, c.currency)} a month
                  </span>
                </span>
                <span className={`shrink-0 text-xs font-medium ${c.listed ? "text-accent" : "text-muted"}`}>{c.listed ? "Public" : "Hidden"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setEditing("new")} className={`${PRIMARY} w-full`}>Add a coach</button>
    </Frame>
  );
}

function CoachEditor({ coach, taken, onSaved }: { coach?: ManagedCoach; taken: string[]; onSaved: () => Promise<void> }) {
  const [email, setEmail] = useState(coach?.email ?? "");
  const [listed, setListed] = useState(coach?.listed ?? true);
  return (
    <div className={CARD}>
      <CoachPageForm
        page={coach}
        forSomeoneElse
        submitLabel={coach ? "Save" : "Add coach"}
        save={async (values) => {
          if (!coach && taken.includes(email.trim().toLowerCase())) throw new Error("That person is already in your list. Open them there to edit.");
          await saveManagedCoach(email, values, listed);
          await onSaved();
        }}
      >
        <Field label="Email they sign in with">
          <input type="email" required readOnly={Boolean(coach)} value={email} onChange={(e) => setEmail(e.target.value)} className={`${INPUT} read-only:opacity-60`} />
        </Field>
        {!coach && <p className="-mt-2 text-xs text-muted">They need a free account first. To be a coach yourself, use your own email.</p>}
        <label className="flex cursor-pointer items-center gap-3 py-1 text-sm">
          <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} className="h-5 w-5 accent-accent" />
          Show in the public list
        </label>
      </CoachPageForm>
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-2 text-2xl font-bold tracking-tight">Manage coaches</h1>
      {children}
    </main>
  );
}
