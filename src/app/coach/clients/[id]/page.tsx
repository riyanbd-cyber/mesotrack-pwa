"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import ClientDiet from "@/components/coach/ClientDiet";
import { ClientMessage, ClientPayments } from "@/components/coach/ClientDetails";
import ClientProgress from "@/components/coach/ClientProgress";
import { useCoach } from "@/components/coach/CoachArea";
import PlanEditor from "@/components/coach/PlanEditor";
import { LoadError, Pills } from "@/components/ui";
import { getClientDiet, getSessions, type CoachLink } from "@/lib/coach";
import type { DietProfile } from "@/lib/dietProfile";
import { useLoad } from "@/lib/useLoad";
import { useWorkoutPlan } from "@/lib/useWorkoutPlan";

type Tab = "progress" | "workout" | "diet" | "notes" | "payments";
const TABS: { id: Tab; label: string }[] = [
  { id: "progress", label: "Progress" },
  { id: "workout", label: "Workout" },
  { id: "diet", label: "Diet" },
  { id: "notes", label: "Notes" },
  { id: "payments", label: "Payments" },
];

export default function ClientPage() {
  const { id } = useParams<{ id: string }>();
  const { clients } = useCoach();
  const client = clients.find((c) => c.id === id && c.status === "active");

  return (
    <>
      <Link href="/coach" className="text-sm text-muted hover:text-fg">‹ Clients</Link>
      {client ? <Client key={client.id} client={client} /> : <p className="mt-4 text-sm">This person isn&apos;t one of your current clients.</p>}
    </>
  );
}

function Client({ client }: { client: CoachLink }) {
  const [tab, setTab] = useState<Tab>("progress");

  return (
    <>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{client.client_name}</h1>
      <p className="mt-1 text-sm text-muted">{[client.goal, client.contact].filter(Boolean).join(" · ")}</p>
      <div className="-mx-2.5 mb-6 mt-4 sm:mx-0">
        <Pills label="Client information" options={TABS} value={tab} onChange={setTab} />
      </div>
      {tab === "progress" && <Progress clientId={client.client_id} />}
      {tab === "workout" && <PlanEditor clientId={client.client_id} />}
      {tab === "diet" && <Diet clientId={client.client_id} />}
      {tab === "notes" && <ClientMessage client={client} />}
      {tab === "payments" && <ClientPayments client={client} />}
    </>
  );
}

function Progress({ clientId }: { clientId: string }) {
  const load = useCallback(() => Promise.all([getSessions(clientId), getClientDiet(clientId)]), [clientId]);
  const { data, error, reload } = useLoad(load);
  const { plan, error: planError } = useWorkoutPlan(clientId);
  if (!data) return error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>;
  // Exercise names come with the plan; the rest is still useful without them.
  if (!plan && !planError) return <p className="text-sm text-muted">Loading...</p>;
  return <ClientProgress sessions={data[0]} diet={data[1]} exercises={plan?.exercises ?? []} days={plan?.days ?? []} />;
}

function Diet({ clientId }: { clientId: string }) {
  const load = useCallback(() => getClientDiet(clientId), [clientId]);
  const { data, error, reload } = useLoad(load);
  if (!data) return error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>;
  return <ClientDiet clientId={clientId} profile={data.profile as DietProfile | undefined} onSaved={reload} />;
}
