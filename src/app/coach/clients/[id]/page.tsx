"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import AboutClient from "@/components/coach/AboutClient";
import ClientDiet from "@/components/coach/ClientDiet";
import ClientFood from "@/components/coach/ClientFood";
import ClientCheatMeals from "@/components/coach/ClientCheatMeals";
import CoachCheckIns from "@/components/coach/CoachCheckIns";
import Chat from "@/components/Chat";
import { ClientNotes, ClientPayments } from "@/components/coach/ClientDetails";
import ProgressView from "@/components/ProgressView";
import { useCoach } from "@/components/coach/CoachArea";
import PlanEditor from "@/components/coach/PlanEditor";
import { LoadError, Pills } from "@/components/ui";
import { getClientDiet, getProgress, type CoachLink } from "@/lib/coach";
import { getAnswers, type ClientAnswers } from "@/lib/clientAnswers";
import { hideNeed, readyMessage } from "@/lib/needsYou";
import { useLoad } from "@/lib/useLoad";

type Tab = "progress" | "workout" | "diet" | "chat" | "account";
const TABS: { id: Tab; label: string }[] = [
  { id: "progress", label: "Progress" },
  { id: "workout", label: "Workout" },
  { id: "diet", label: "Diet" },
  { id: "chat", label: "Chat" },
  { id: "account", label: "Account" },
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
  const { uid, unread, reload } = useCoach();
  // "Needs you today" opens the right place, with a message ready to send.
  const params = useSearchParams();
  const asked = TABS.find((t) => t.id === params.get("tab"))?.id;
  const about = params.get("about");
  const day = Number(params.get("day") ?? NaN);
  const [tab, setTab] = useState<Tab>(asked ?? (unread[client.id] ? "chat" : "progress"));
  const loadAnswers = useCallback(() => getAnswers(client.id), [client.id]);
  const { data: answers } = useLoad(loadAnswers);

  return (
    <>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">{client.client_name}</h1>
      <p className="mt-1 text-sm text-muted">{[client.goal, client.contact].filter(Boolean).join(" · ")}</p>
      <div className="-mx-2.5 mb-6 mt-4 sm:mx-0">
        <Pills label="Client information" options={TABS} value={tab} onChange={setTab} />
      </div>
      {tab === "progress" && (
        <div className="flex flex-col gap-8">
          <CoachCheckIns linkId={client.id} client={client.client_name} day={client.checkin_day} onChanged={reload} />
          <Progress clientId={client.client_id} />
        </div>
      )}
      {tab === "workout" && <PlanEditor clientId={client.client_id} name={client.client_name} answers={answers} startDay={day >= 0 && day <= 6 ? day : undefined} />}
      {tab === "diet" && <Diet client={client} answers={answers} />}
      {tab === "chat" && (
        <Chat
          linkId={client.id} uid={uid} name={client.client_name} start={readyMessage(about, client.client_name)}
          onSent={() => about && hideNeed(`${client.id}:${about}:`)}
        />
      )}
      {tab === "account" && (
        <div className="flex flex-col gap-8">
          <ClientPayments client={client} />
          <ClientNotes client={client} />
        </div>
      )}
    </>
  );
}

function Progress({ clientId }: { clientId: string }) {
  const load = useCallback(() => getProgress(clientId), [clientId]);
  const { data, error, reload } = useLoad(load);
  if (!data) return error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>;
  return <ProgressView {...data} />;
}

function Diet({ client, answers }: { client: CoachLink; answers: ClientAnswers | null | undefined }) {
  const { page } = useCoach();
  const clientId = client.client_id;
  const load = useCallback(() => getClientDiet(clientId), [clientId]);
  const { data, error, reload } = useLoad(load);
  if (!data) return error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>;
  return (
    <div className="flex flex-col gap-8">
      <ClientCheatMeals client={client} data={data} onFresh={reload} />
      <AboutClient answers={answers} name={client.client_name} part="diet" />
      <ClientFood data={data} />
      <ClientDiet clientId={clientId} name={client.client_name} coachName={page.name} data={data} avoid={answers?.avoid_foods ?? ""} onSaved={reload} />
    </div>
  );
}
