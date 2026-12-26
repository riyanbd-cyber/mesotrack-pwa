'use client';

import { useState } from 'react';
import Link from 'next/link';
import { saveCoachRequest } from '@/lib/coaching';

type Coach = {
  id: string;
  name: string;
  title: string;
  specialty: string;
  bio: string;
  credentials: string[];
  monthlyFeeBdt: number;
  monthlyFeeUsd: number;
  spotsAvailable: number;
  checkInCadence: string;
  bestFor: string;
};

const COACHES: Coach[] = [
  { id: 'coach-1', name: 'Coach One', title: 'Hypertrophy & Contest Prep', specialty: 'WNBF / Classic Physique Prep', bio: 'High-precision weekly volume, RIR targeting, and peaking protocols for natural athletes.', credentials: ['Natural Bodybuilding Prep', 'Biomechanics Specialist'], monthlyFeeBdt: 8000, monthlyFeeUsd: 65, spotsAvailable: 4, checkInCadence: 'Weekly audit · <24h reply', bestFor: 'Natural prep & stage peaking' },
  { id: 'coach-2', name: 'Coach Two', title: 'Head Coach · Recomposition', specialty: 'Fat Loss & Strength Retention', bio: 'Structured progressive overload paired with simple, macro-tracked meal plans tailored to your routine.', credentials: ['Macro & Nutrition Strategist', 'Recomp Specialist'], monthlyFeeBdt: 10000, monthlyFeeUsd: 85, spotsAvailable: 3, checkInCadence: 'Bi-weekly calls · Daily chat', bestFor: 'Fat loss while keeping strength' },
  { id: 'coach-3', name: 'Coach Three', title: 'Strength & Hypertrophy', specialty: 'Upper/Lower & PPL Splits', bio: 'Joint-friendly programming focused on bringing up lagging muscle groups without junk volume.', credentials: ['Strength & Conditioning', 'Lagging-Part Focus'], monthlyFeeBdt: 7500, monthlyFeeUsd: 60, spotsAvailable: 5, checkInCadence: 'Weekly video form review', bestFor: 'Lagging parts & joint health' },
];

export default function CoachingPage() {
  const [selected, setSelected] = useState<Coach | null>(COACHES[0]);
  const [goal, setGoal] = useState('Hypertrophy & Lean Bulk');
  const [days, setDays] = useState(5);
  const [clientName, setClientName] = useState('');
  const [contact, setContact] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return (
    <main className="min-h-screen bg-[#0a0d0e] text-emerald-200 px-4 py-10 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">Meso & Diet Coaching</p>
          <h1 className="text-3xl font-bold tracking-tight mt-1">Choose Your Coach</h1>
          <p className="text-sm text-emerald-200 mt-1">Tap any coach in the frame below to view their bio, specialty, and monthly fee.</p>
        </div>
        <Link href="/coach/workspace" className="text-xs px-3 py-2 rounded-lg border border-emerald-500/30 text-emerald-200 hover:border-emerald-500/60">
          Coach / My Plan →
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="rounded-xl border border-emerald-500/30 bg-[#111618] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">01 · Zero Guesswork</p>
          <p className="text-sm font-medium text-white mt-1">Custom Split, Reps & RIR</p>
          <p className="text-xs text-emerald-200 mt-1">Weekly load targets adjusted to break plateaus without junk volume.</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-[#111618] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">02 · Live Sync</p>
          <p className="text-sm font-medium text-white mt-1">Macro & Refeed Adjustments</p>
          <p className="text-xs text-emerald-200 mt-1">Protein, carb, and waist-trend adjustments synced directly to your tracker.</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-[#111618] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">03 · Accountability</p>
          <p className="text-sm font-medium text-white mt-1">Weekly Muscle-Map Audit</p>
          <p className="text-xs text-emerald-200 mt-1">Color-coded compliance review so lagging groups never get skipped.</p>
        </div>
      </div>

      <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden border border-emerald-500/30 bg-emerald-500/15">
        <img src="/images/coaches-trio.jpg" alt="Three coaches standing together" className="w-full h-full object-cover" />
        <div className="absolute inset-0 grid grid-cols-3">
          {COACHES.map((coach) => {
            const isActive = selected?.id === coach.id;
            return (
              <button key={coach.id} type="button" onClick={() => { setSelected(coach); setSubmitted(false); }} className={`group relative flex flex-col justify-end p-4 text-left transition-all border-r last:border-r-0 border-emerald-500/30 ${isActive ? 'bg-emerald-500/15 ring-2 ring-inset ring-emerald-400' : 'bg-gradient-to-t from-black/80 via-black/10 to-transparent hover:bg-emerald-500/10'}`}>
                <span className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">{coach.specialty}</span>
                <span className="text-lg font-bold text-white leading-tight">{coach.name}</span>
                <span className="text-xs text-emerald-200 mt-0.5">৳{coach.monthlyFeeBdt.toLocaleString()}/mo · Tap for details</span>
              </button>
            );
          })}
        </div>
      </div>
      {selected ? (
        <section className="mt-6 rounded-2xl border border-emerald-500/30 bg-[#111618] p-6 grid md:grid-cols-2 gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">{selected.title}</p>
            <h2 className="text-2xl font-bold mt-1">{selected.name}</h2>
            <p className="text-sm text-emerald-200 mt-3 leading-relaxed">{selected.bio}</p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-2">
                <span className="block text-emerald-200">Best for</span>
                <span className="font-medium text-emerald-200">{selected.bestFor}</span>
              </div>
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-3 py-2">
                <span className="block text-emerald-200">Check-in cadence</span>
                <span className="font-medium text-emerald-200">{selected.checkInCadence}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              {selected.credentials.map((c) => (<span key={c} className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-200">{c}</span>))}
            </div>
            <div className="mt-6 pt-4 border-t border-emerald-500/30 flex items-baseline gap-3">
              <span className="text-3xl font-bold text-white">৳{selected.monthlyFeeBdt.toLocaleString()}</span>
              <span className="text-sm text-emerald-200">/ month (≈ ${selected.monthlyFeeUsd} USD)</span>
              <span className="ml-auto text-xs text-emerald-400">{selected.spotsAvailable} spots left</span>
            </div>
          </div>
          <div className="bg-emerald-500/15 border border-emerald-500/30 rounded-xl p-5">
            {submitted ? (
              <div className="h-full flex flex-col justify-center items-start gap-2">
                <p className="text-emerald-400 font-semibold">Request Sent to {selected.name}</p>
                <p className="text-sm text-emerald-200">Once confirmed, your side-by-side Coach Plan & Muscle-Map Compliance Tracker will unlock under <strong>My Coach</strong>.</p>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); saveCoachRequest({ coachId: selected.id, coachName: selected.name, clientName: clientName.trim(), contact: contact.trim(), goal, daysPerWeek: days, status: 'active', createdAt: new Date().toISOString() }); setSubmitted(true); }} className="space-y-4">
                <h3 className="font-semibold text-base">Hire {selected.name}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-emerald-200 mb-1">Your Name</label>
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-emerald-200 mb-1">WhatsApp / Email</label>
                    <input
                      type="text"
                      required
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="+880... or email"
                      className="w-full rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-emerald-200 mb-1">Primary Goal</label>
                  <select value={goal} onChange={(e) => setGoal(e.target.value)} className="w-full rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-sm">
                    <option>Hypertrophy & Lean Bulk</option>
                    <option>Fat Loss / Cutting</option>
                    <option>WNBF / Contest Prep</option>
                    <option>Body Recomposition</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-emerald-200 mb-1">Days per week</label>
                  <input type="number" min={3} max={6} value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-full rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-sm" />
                </div>
                <ul className="text-xs text-emerald-200 space-y-1">
                  <li>• Custom weekly split, target sets, reps & RIR</li>
                  <li>• Macro-tracked meal plan synced with Diet Tracker</li>
                  <li>• Weekly Muscle-Map compliance audit (faded / green / red)</li>
                </ul>
                <button type="submit" className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-sm transition">
                  Confirm & Hire {selected.name}
                </button>
                <p className="text-[11px] text-center text-emerald-200">No lock-in contract · Cancel or switch coaches anytime.</p>
              </form>
            )}
          </div>
        </section>
      ) : (
        <div className="mt-6 rounded-xl border border-dashed border-emerald-500/30 p-6 text-center text-sm text-emerald-200">
          Select one of the three coaches above to see their bio, credentials, and fees.
        </div>
      )}
    </main>
  );
}
