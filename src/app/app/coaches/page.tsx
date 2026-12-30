"use client";

import { useState } from "react";
import CertificateReview from "@/components/coach/CertificateReview";
import CoachPageForm from "@/components/coach/CoachPageForm";
import { CARD, Field, INPUT, LoadError, PRIMARY } from "@/components/ui";
import { getUserId, isSiteAdmin, listManagedCoaches, money, saveManagedCoach, type ManagedCoach } from "@/lib/coach";
import { isExpired, listCertificates, type SentCertificate } from "@/lib/certificates";
import { useLoad } from "@/lib/useLoad";

async function load(): Promise<{ coaches: ManagedCoach[]; certificates: SentCertificate[] } | "not-owner"> {
  if (!(await getUserId()) || !(await isSiteAdmin())) return "not-owner";
  const [coaches, certificates] = await Promise.all([listManagedCoaches(), listCertificates()]);
  return { coaches, certificates };
}

/** For the site owner: add coaches, edit their pages and choose who is in the public list. */
export default function ManageCoachesPage() {
  const { data, error, reload } = useLoad(load);
  const [editing, setEditing] = useState<ManagedCoach | "new" | null>(null);

  if (!data) return <Frame>{error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>}</Frame>;
  if (data === "not-owner") return <Frame><p className="text-sm text-muted">Only the site owner can open this page.</p></Frame>;

  const certificateOf = (id: string) => data.certificates.find((c) => c.coach_id === id);
  const certified = (id: string) => {
    const c = certificateOf(id);
    return c?.status === "approved" && !isExpired(c);
  };
  const waiting = data.certificates.filter((c) => c.status === "pending");

  if (editing) {
    const sent = editing === "new" ? undefined : certificateOf(editing.user_id);
    return (
      <Frame>
        <button type="button" onClick={() => setEditing(null)} className="mb-4 cursor-pointer text-sm text-muted hover:text-fg">‹ All coaches</button>
        <CoachEditor
          coach={editing === "new" ? undefined : editing}
          taken={data.coaches.map((c) => c.email.toLowerCase())}
          onSaved={async () => {
            await reload();
            setEditing(null);
          }}
        />
        {sent && sent.status !== "pending" && (
          <section className="mt-8">
            <h2 className="mb-3 text-base font-semibold">Approval</h2>
            <CertificateReview key={sent.sent_at + sent.status} certificate={sent} onDone={reload} />
          </section>
        )}
      </Frame>
    );
  }
  return (
    <Frame>
      <p className="mb-6 text-sm text-muted">Coaches need your approval before they can take clients or show up in the public list.</p>
      {waiting.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-base font-semibold">Applications to check</h2>
          <div className="flex flex-col gap-3">
            {waiting.map((c) => <CertificateReview key={c.coach_id + c.sent_at} certificate={c} onDone={reload} />)}
          </div>
        </section>
      )}
      {data.coaches.length === 0 ? (
        <p className="mb-6 text-sm">No coaches yet. Add your first one below.</p>
      ) : (
        <ul className="mb-6 divide-y divide-line rounded-2xl bg-panel">
          {data.coaches.map((c) => (
            <li key={c.user_id}>
              <button type="button" onClick={() => setEditing(c)} className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {c.email} · {Number(c.clients)} {Number(c.clients) === 1 ? "client" : "clients"} · {money(c.monthly_fee, c.currency)} a month
                  </span>
                </span>
                <span className={`shrink-0 text-xs font-medium ${!certified(c.user_id) ? "text-amber-300" : c.listed ? "text-accent" : "text-muted"}`}>
                  {!certified(c.user_id) ? "Not approved" : c.listed ? "Public" : "Hidden"}
                </span>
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
        {!coach && <p className="-mt-2 text-xs text-muted">They need a free account first, and they apply for approval from their own coach page. To be a coach yourself, use your own email.</p>}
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
