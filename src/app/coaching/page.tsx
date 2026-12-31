"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import BkashPay from "@/components/BkashPay";
import ClientCalls from "@/components/calls/ClientCalls";
import CertifiedBadge from "@/components/CertifiedBadge";
import Chat from "@/components/Chat";
import ClientCheckIns from "@/components/ClientCheckIns";
import StartingQuestions from "@/components/StartingQuestions";
import { CARD, Field, INPUT, LoadError, PRIMARY, SECONDARY } from "@/components/ui";
import {
  endCoaching, getBkash, getCoach, getLastClaim, getMyCoachLink, getMyCoachPage, getUserId, listCoaches, money, requestCoach,
  requestCoachPaid, sendPayment,
  type Claim, type CoachLink, type CoachPage,
} from "@/lib/coach";
import { getBadges, type Badge } from "@/lib/certificates";
import { useLoad } from "@/lib/useLoad";

export default function CoachingPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <Suspense fallback={<p className="text-sm text-muted">Loading...</p>}>
        <Coaching />
      </Suspense>
    </main>
  );
}

function Coaching() {
  const invite = useSearchParams().get("c");
  const load = useCallback(async () => {
    const uid = await getUserId();
    const [link, myPage] = uid ? await Promise.all([getMyCoachLink(uid), getMyCoachPage(uid)]) : [null, null];
    const wanted = link?.coach_id ?? invite;
    const coach = wanted ? await getCoach(wanted) : null;
    const coaches = wanted ? [] : await listCoaches();
    const badges = await getBadges((coach ? [coach] : coaches).map((c) => c.user_id));
    return { uid, link, myPage, coach, coaches, badges };
  }, [invite]);
  const { data, error, reload } = useLoad(load);
  const [picked, setPicked] = useState<CoachPage | null>(null);
  const router = useRouter();
  // Coaches tapping "Coach" want their clients, not a list of coaches.
  const isCoach = Boolean(data?.myPage && !data.link && !invite);
  useEffect(() => {
    if (isCoach) router.replace("/coach");
  }, [isCoach, router]);

  if (!data || isCoach) {
    return (
      <>
        <h1 className="mb-4 text-2xl font-bold tracking-tight">Coaching</h1>
        {error ? <LoadError message={error} onRetry={() => void reload()} /> : <p className="text-sm text-muted">Loading...</p>}
      </>
    );
  }

  const { badges } = data;
  const badgeOf = (id?: string) => (badges === "off" ? undefined : badges.find((b) => b.coach_id === id));
  const footer = (
    <Link href="/coach" className="mt-10 flex items-center justify-between gap-4 rounded-2xl bg-panel px-5 py-4">
      <span>
        <span className="block text-sm font-medium">{data.myPage ? "Manage your clients" : "Are you a coach?"}</span>
        <span className="mt-0.5 block text-xs text-muted">
          {data.myPage ? "Clients, plans and revenue" : "Set up your page, manage clients and track your income"}
        </span>
      </span>
      <span aria-hidden="true" className="text-muted">›</span>
    </Link>
  );

  if (data.link) {
    return (
      <>
        <MyCoach uid={data.uid} link={data.link} coach={data.coach} badge={badgeOf(data.coach?.user_id)} onChanged={reload} />
        {footer}
      </>
    );
  }

  const coach = data.coach ?? picked;
  if (coach) {
    return (
      <>
        {!data.coach && (
          <button type="button" onClick={() => setPicked(null)} className="mb-2 cursor-pointer text-sm text-muted hover:text-fg">
            ‹ All coaches
          </button>
        )}
        <AskCoach coach={coach} badge={badgeOf(coach.user_id)} open={badges === "off" || Boolean(badgeOf(coach.user_id))} uid={data.uid} onSent={reload} />
        {footer}
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Find a coach</h1>
      <p className="mb-6 mt-1 text-sm text-muted">
        {invite ? "That invite link doesn't work. Ask your coach for a new one." : "Approved coaches who adjust your workouts and diet as you go."}
      </p>
      {data.coaches.length === 0 ? (
        <div className={CARD}>
          <p className="font-medium">No coaches are listed yet</p>
          <p className="mt-1 text-sm text-muted">Already have a coach? Ask them for their invite link and open it here.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.coaches.map((c) => (
            <li key={c.user_id}>
              <button type="button" onClick={() => setPicked(c)} className={`${CARD} flex w-full cursor-pointer items-center gap-4 text-left hover:bg-field`}>
                <Initial name={c.name} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block truncate text-sm text-muted">{c.headline}</span>
                  {badgeOf(c.user_id) && <CertifiedBadge badge={badgeOf(c.user_id)!} short />}
                </span>
                <span className="shrink-0 text-right text-sm font-semibold">
                  {money(c.monthly_fee, c.currency)}
                  <span className="block text-xs font-normal text-muted">a month</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {footer}
    </>
  );
}

function Initial({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent/15 text-lg font-bold text-accent">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function AskCoach({ coach, badge, open, uid, onSent }: { coach: CoachPage; badge?: Badge; open: boolean; uid: string | null; onSent: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [goal, setGoal] = useState("");
  const [trx, setTrx] = useState("");
  const [status, setStatus] = useState("");
  const free = Number(coach.monthly_fee) <= 0;
  const loadNumber = useCallback(async () => (uid && !free && open ? getBkash(coach.user_id) : null), [uid, free, open, coach.user_id]);
  const bkash = useLoad(loadNumber);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    try {
      if (bkash.data) await requestCoachPaid(coach.user_id, name, contact, goal, trx);
      else await requestCoach(coach.user_id, name, contact, goal);
      await onSent();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't send your request.");
    }
  }

  return (
    <>
      <div className="flex items-center gap-4">
        <Initial name={coach.name} />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{coach.name}</h1>
          <p className="text-sm text-muted">{coach.headline}</p>
          {badge && <CertifiedBadge badge={badge} />}
        </div>
      </div>
      {coach.bio && <p className="mt-5 whitespace-pre-line text-sm leading-relaxed">{coach.bio}</p>}
      <p className="mt-5 text-3xl font-bold tracking-tight">
        {money(coach.monthly_fee, coach.currency)} <span className="text-base font-normal text-muted">a month</span>
      </p>
      <p className="mt-1 text-sm text-muted">You pay your coach directly. Nothing is charged here.</p>

      <div className={`${CARD} mt-6`}>
        {uid === coach.user_id ? (
          <p className="text-sm text-muted">This is your own page, the way clients see it.</p>
        ) : !open ? (
          <p className="text-sm">{coach.name} can&apos;t take clients yet. They haven&apos;t been approved as a coach. Please don&apos;t send any money before that.</p>
        ) : !coach.accepting ? (
          <p className="text-sm">{coach.name} isn&apos;t taking new clients right now.</p>
        ) : !uid ? (
          <>
            <p className="mb-4 text-sm">Create a free account or sign in to ask {coach.name} to coach you.</p>
            <div className="grid grid-cols-2 gap-2">
              <Link href={`/auth?mode=signup&next=${encodeURIComponent(`/coaching?c=${coach.user_id}`)}`} className={PRIMARY}>Sign up</Link>
              <Link href={`/auth?mode=login&next=${encodeURIComponent(`/coaching?c=${coach.user_id}`)}`} className={SECONDARY}>Sign in</Link>
            </div>
          </>
        ) : bkash.data === undefined ? (
          bkash.error ? <LoadError message={bkash.error} onRetry={() => void bkash.reload()} /> : <p className="text-sm text-muted">Loading...</p>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="Your name">
              <input required maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
            </Field>
            <Field label="WhatsApp or email">
              <input required maxLength={120} value={contact} onChange={(e) => setContact(e.target.value)} className={INPUT} />
            </Field>
            <Field label="What do you want to achieve?">
              <textarea required rows={3} maxLength={300} value={goal} onChange={(e) => setGoal(e.target.value)} className={INPUT} />
            </Field>
            {bkash.data && <BkashPay number={bkash.data} amount={money(coach.monthly_fee, coach.currency)} trx={trx} onTrx={setTrx} />}
            <p className="text-xs leading-relaxed text-muted">
              {bkash.data && `${coach.name} checks your payment before accepting you. `}If {coach.name} accepts, they can see your workouts, meals, weight and body stats, and change your workout plan and
              calorie target. You can stop at any time, and their access ends straight away.
            </p>
            <button type="submit" disabled={status === "saving"} className={PRIMARY}>
              {status === "saving" ? "Sending..." : "Ask to join"}
            </button>
            {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
          </form>
        )}
      </div>
    </>
  );
}

function MyCoach({ uid, link, coach, badge, onChanged }: { uid: string | null; link: CoachLink; coach: CoachPage | null; badge?: Badge; onChanged: () => Promise<void> }) {
  const [error, setError] = useState("");
  const name = coach?.name ?? "Your coach";
  const waiting = link.status === "requested";
  const loadPayment = useCallback(async () => {
    const [number, claim] = await Promise.all([Number(link.monthly_fee) > 0 ? getBkash(link.coach_id) : null, getLastClaim(link.id)]);
    return { number, claim };
  }, [link.id, link.coach_id, link.monthly_fee]);
  const payment = useLoad(loadPayment);
  const checking = payment.data?.claim?.status === "pending";

  async function end() {
    if (waiting && checking && !window.confirm(`You've already sent a payment. Cancelling doesn't return your money, so ask ${name} for it back. Cancel anyway?`)) return;
    if (!waiting && !window.confirm(`Stop working with ${name}? They'll lose access to your workouts and diet straight away.`)) return;
    setError("");
    try {
      await endCoaching(link.id);
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
    }
  }

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold tracking-tight">{waiting ? "Request sent" : "Your coach"}</h1>
      <div className={`${CARD} flex items-center gap-4`}>
        <Initial name={name} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{name}</p>
          <p className="truncate text-sm text-muted">{waiting ? (checking ? "Checking your payment" : "Waiting for them to accept") : coach?.headline}</p>
          {badge && <CertifiedBadge badge={badge} />}
        </div>
        {coach && (
          <p className="shrink-0 text-right text-sm font-semibold">
            {money(link.monthly_fee, coach.currency)}
            <span className="block text-xs font-normal text-muted">a month</span>
          </p>
        )}
      </div>
      {payment.error && !payment.data && (
        <div className="mt-3"><LoadError message={payment.error} onRetry={() => void payment.reload()} /></div>
      )}
      {payment.data && coach && (
        <Payment link={link} coach={coach} number={payment.data.number} claim={payment.data.claim} onSent={payment.reload} />
      )}
      {link.message && (
        <section className={`${CARD} mt-3`}>
          <h2 className="text-xs text-muted">Message from {name}</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{link.message}</p>
        </section>
      )}
      {!waiting && uid && (
        <div className="mt-8 flex flex-col gap-8">
          <StartingQuestions linkId={link.id} coach={name} />
          <ClientCalls linkId={link.id} coachId={link.coach_id} uid={uid} coach={name} />
          <ClientCheckIns linkId={link.id} uid={uid} coach={name} day={link.checkin_day} />
          <section aria-label="Chat">
            <h2 className="mb-3 text-base font-semibold">Chat</h2>
            <Chat linkId={link.id} uid={uid} name={name} />
          </section>
        </div>
      )}
      {!waiting && (
        <p className="mt-4 text-sm text-muted">
          Changes from {name} show up in your Workout and Diet pages. They can see your workouts, meals, weight and body stats.
        </p>
      )}
      <button type="button" onClick={() => void end()} className="mt-4 cursor-pointer py-2 text-sm font-medium text-rose-300">
        {waiting ? "Cancel request" : "Stop coaching"}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
    </>
  );
}

/** Shows what happened to the last payment, and lets the client send another one. */
function Payment({ link, coach, number, claim, onSent }: {
  link: CoachLink; coach: CoachPage; number: string | null; claim: Claim | null; onSent: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [trx, setTrx] = useState("");
  const [status, setStatus] = useState("");
  const rejected = claim?.status === "rejected";
  const showForm = Boolean(number) && claim?.status !== "pending" && (open || rejected);
  if (!number && !claim) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    try {
      await sendPayment(link.id, trx);
      setTrx("");
      setOpen(false);
      setStatus("");
      await onSent();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn't send it.");
    }
  }

  return (
    <section className={`${CARD} mt-3`}>
      <h2 className="text-base font-semibold">Payment</h2>
      {claim && (
        <p className={`mt-1 text-sm ${rejected ? "text-amber-300" : "text-muted"}`}>
          {claim.status === "pending" && `${coach.name} is checking transaction ID ${claim.trx_id}.`}
          {claim.status === "confirmed" &&
            `${money(claim.amount, coach.currency)} received, sent ${new Date(claim.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}.`}
          {rejected && `${coach.name} couldn't find transaction ID ${claim.trx_id}. Check it in your bKash app and send it again.`}
        </p>
      )}
      {showForm && number ? (
        <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
          <BkashPay number={number} amount={money(link.monthly_fee, coach.currency)} trx={trx} onTrx={setTrx} />
          <button type="submit" disabled={status === "saving"} className={PRIMARY}>{status === "saving" ? "Sending..." : "Send transaction ID"}</button>
          {status && status !== "saving" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
        </form>
      ) : (
        number && claim?.status !== "pending" && (
          <button type="button" onClick={() => setOpen(true)} className={`${SECONDARY} mt-4 w-full`}>Pay with bKash</button>
        )
      )}
    </section>
  );
}
