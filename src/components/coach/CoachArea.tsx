"use client";

import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import CoachPageForm from "@/components/coach/CoachPageForm";
import { LoadError, PRIMARY } from "@/components/ui";
import { getLastWorkouts, getMyCoachPage, getUnread, getUserId, listClients, listPayments, listWaitingClaims, saveCoachPage, type Claim, type CoachLink, type CoachPage, type Payment } from "@/lib/coach";
import { getMyCertificate, type Certificate } from "@/lib/certificates";
import { isNews, listCalls } from "@/lib/calls";
import { getCheckInNews } from "@/lib/checkins";
import { getNeeds, type Need } from "@/lib/needsYou";
import { useLoad } from "@/lib/useLoad";

type CoachData = {
  uid: string;
  page: CoachPage;
  clients: CoachLink[];
  payments: Payment[];
  claims: Claim[];
  lastWorkouts: Record<string, string>;
  unread: Record<string, number>;
  /** Clients whose latest check-in has no reply yet, by coaching link. */
  toAnswer: string[];
  /** "off" until certificates are switched on in the database. */
  certificate: Certificate | null | "off";
  /** A client booked or cancelled a call and the coach hasn't looked yet. */
  callNews: boolean;
  /** Clients who could use some help today. */
  needs: Need[];
  reload: () => Promise<void>;
};
const CoachContext = createContext<CoachData | null>(null);

export function useCoach(): CoachData {
  const value = useContext(CoachContext);
  if (!value) throw new Error("useCoach must be used inside CoachArea");
  return value;
}

async function loadCoach() {
  const uid = await getUserId();
  if (!uid) return { uid: null, page: null, callNews: false, certificate: null, clients: [], payments: [], claims: [], lastWorkouts: {}, unread: {}, toAnswer: [], needs: [] };
  const page = await getMyCoachPage(uid);
  if (!page) return { uid, page, callNews: false, certificate: null, clients: [], payments: [], claims: [], lastWorkouts: {}, unread: {}, toAnswer: [], needs: [] };
  const [clients, payments, claims, certificate] = await Promise.all([
    listClients(uid), listPayments(uid), listWaitingClaims(uid), getMyCertificate(uid),
  ]);
  // Only hints in the client list, so the page still opens without them.
  const active = clients.filter((c) => c.status === "active").map((c) => c.client_id);
  const [lastWorkouts, unread, toAnswer, callNews] = await Promise.all([
    getLastWorkouts(active).catch((): Record<string, string> => ({})),
    getUnread(uid).catch((): Record<string, number> => ({})),
    getCheckInNews(uid).then((n) => n.toAnswer, (): string[] => []),
    listCalls().then((calls) => calls.some((c) => c.coach_id === uid && isNews(c, uid)), () => false),
  ]);
  const needs = await getNeeds(clients.filter((c) => c.status === "active"), lastWorkouts).catch((): Need[] => []);
  return { uid, page, clients, payments, claims, lastWorkouts, unread, toAnswer, certificate, callNews, needs };
}

const TABS = [
  { href: "/coach", label: "Clients" },
  { href: "/coach/calls", label: "Calls" },
  { href: "/coach/revenue", label: "Revenue" },
  { href: "/coach/settings", label: "My page" },
];

/** Loads the coach's own data once and shares it with every coach screen. */
export default function CoachArea({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data, error, reload } = useLoad(loadCoach);

  if (!data) {
    return (
      <Frame title="Coach">
        {error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>}
      </Frame>
    );
  }
  if (!data.uid) {
    return (
      <Frame title="Coach on Meso & Diet">
        <p className="mb-6 text-sm text-muted">Sign in to manage your clients, their plans and your income.</p>
        <Link href="/auth?mode=login&next=/coach" className={`${PRIMARY} block`}>Sign in</Link>
      </Frame>
    );
  }
  if (!data.page) {
    const uid = data.uid;
    return (
      <Frame title="Set up your coach page">
        <p className="mb-6 text-sm text-muted">This is what clients see. You can change it later. Next, you&apos;ll apply to be approved as a coach.</p>
        <CoachPageForm
          save={async (values) => {
            await saveCoachPage(uid, values, true);
            await reload();
          }}
        />
      </Frame>
    );
  }

  return (
    <CoachContext value={{ uid: data.uid, page: data.page, clients: data.clients, payments: data.payments, claims: data.claims, lastWorkouts: data.lastWorkouts, unread: data.unread, toAnswer: data.toAnswer, certificate: data.certificate, callNews: data.callNews, needs: data.needs, reload }}>
      <main className={`mx-auto px-4 py-6 ${pathname.endsWith("/pictures") ? "max-w-5xl" : "max-w-2xl"}`}>
        {!pathname.startsWith("/coach/clients/") && (
          <>
            <h1 className="text-2xl font-bold tracking-tight">Coach</h1>
            <nav aria-label="Coach" className="mb-6 mt-4 flex gap-1">
              {TABS.map((tab) => (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={pathname === tab.href ? "page" : undefined}
                  className={`rounded-full px-3.5 py-2 text-sm font-medium ${
                    pathname === tab.href ? "bg-field text-fg" : "text-muted hover:text-fg"
                  }`}
                >
                  {tab.label}
                  {tab.href === "/coach/calls" && data.callNews && (
                    <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-accent"><span className="sr-only">New</span></span>
                  )}
                </Link>
              ))}
            </nav>
          </>
        )}
        {children}
      </main>
    </CoachContext>
  );
}

function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-2 text-2xl font-bold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}
