'use client';
import { computeNutritionTargets, readStoredDietProfileForClient, readStoredDietTargets, writeStoredDietProfileForClient, type DietGoal, type DietProfileInput, type DietSex } from "@/lib/nutritionTargets";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { clearCoachRequest, getSavedCoachRequest, type CoachRequest } from '@/lib/coaching';
import FastedCheckIn from '@/components/FastedCheckIn';

type Role = 'client' | 'coach';
type DayNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const DAYS: DayNumber[] = [1, 2, 3, 4, 5, 6, 7];

const CARDIO_MACHINES = [
  'Walking (Outdoor)',
  'Treadmill',
  'Stair Climber / StairMaster',
  'Elliptical (Cross Trainer)',
  'Spinning Bike',
  'Upright / Recumbent Bike',
  'Air Bike',
  'Rowing Machine',
] as const;

const CARDIO_PACES = [
  'Easy Walk',
  'Brisk Walk',
  'Incline Walk',
  'Light Jog',
  'Hard Intervals',
] as const;

type PlanRow = {
  id: string;
  exercise: string;
  muscle: string;
  targetSets: number;
  targetReps: string;
  targetRir: string;
  actualWeight: string;
  actualReps: string;
  done: boolean;
};

type ActiveRestConfig = {
  enabled: boolean;
  machine: string;
  pace: string;
  duration: string;
  stepGoal: string;
  focusNote: string;
  completed: boolean;
  actualLog: string;
};

type DayPlan = {
  rows: PlanRow[];
  activeRest: ActiveRestConfig;
};

type DayPlans = Record<DayNumber, DayPlan>;
type PlansByClient = Record<string, DayPlans>;

type ClientSummary = {
  id: string;
  name: string;
  goal: string;
  daysPerWeek: number;
  compliance: number;
  status: 'active' | 'pending';
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  lastCheckIn: string;
  coachNote: string;
};

const SEED_CLIENTS: ClientSummary[] = [
  {
    id: 'c1',
    name: 'Tariq Rahman',
    goal: 'WNBF Classic Physique Prep',
    daysPerWeek: 6,
    compliance: 94,
    status: 'active',
    kcal: 2080,
    protein: 175,
    carbs: 245,
    fat: 45,
    lastCheckIn: 'Today · 84.6 kg',
    coachNote: 'Hold pendulum calf raises for a full 2s stretch at the bottom. Great adherence this week.',
  },
  {
    id: 'c2',
    name: 'Nabil Hasan',
    goal: 'Lean Bulk · Hypertrophy',
    daysPerWeek: 5,
    compliance: 88,
    status: 'active',
    kcal: 2850,
    protein: 170,
    carbs: 390,
    fat: 65,
    lastCheckIn: 'Yesterday · 72.1 kg',
    coachNote: 'Add +2.5 kg to your top set on incline DB press if you hit 10 clean reps.',
  },
  {
    id: 'c3',
    name: 'Farhan Ahmed',
    goal: 'Fat Loss & Strength Retention',
    daysPerWeek: 4,
    compliance: 0,
    status: 'pending',
    kcal: 2150,
    protein: 165,
    carbs: 240,
    fat: 55,
    lastCheckIn: 'New Request · Dhaka',
    coachNote: 'Waiting for coach acceptance to unlock weekly plan.',
  },
];

const defaultActiveRest = (enabled = false): ActiveRestConfig => ({
  enabled,
  machine: 'Treadmill',
  pace: 'Incline Walk',
  duration: '30 min',
  stepGoal: '8,000 steps',
  focusNote: 'Keep it light and recover well. Only do make-up exercises if you missed them earlier.',
  completed: false,
  actualLog: '',
});

const makeSeedDayPlan = (day: DayNumber): DayPlan => {
  const presets: Record<DayNumber, DayPlan> = {
    1: {
      activeRest: defaultActiveRest(false),
      rows: [
        { id: 'd1-1', exercise: 'Incline Dumbbell Bench Press', muscle: 'Upper Chest', targetSets: 3, targetReps: '8-10', targetRir: '1-2', actualWeight: '', actualReps: '', done: false },
        { id: 'd1-2', exercise: 'Machine Chest Press', muscle: 'Chest', targetSets: 3, targetReps: '8-12', targetRir: '1', actualWeight: '', actualReps: '', done: false },
        { id: 'd1-3', exercise: 'Cable Lateral Raise', muscle: 'Delts', targetSets: 4, targetReps: '12-15', targetRir: '1', actualWeight: '', actualReps: '', done: false },
      ],
    },
    2: {
      activeRest: defaultActiveRest(false),
      rows: [
        { id: 'd2-1', exercise: 'Chest-Supported T-Bar Row', muscle: 'Upper Back', targetSets: 3, targetReps: '8-12', targetRir: '1-2', actualWeight: '', actualReps: '', done: false },
        { id: 'd2-2', exercise: 'Wide-Grip Cable Pulldown', muscle: 'Lats', targetSets: 3, targetReps: '10-12', targetRir: '1', actualWeight: '', actualReps: '', done: false },
        { id: 'd2-3', exercise: 'Reverse Pec Deck Fly', muscle: 'Rear Delts', targetSets: 3, targetReps: '12-15', targetRir: '1-2', actualWeight: '', actualReps: '', done: false },
      ],
    },
    3: {
      activeRest: defaultActiveRest(false),
      rows: [
        { id: 'd3-1', exercise: 'Lying Leg Curl', muscle: 'Hamstrings', targetSets: 3, targetReps: '10-12', targetRir: '1', actualWeight: '', actualReps: '', done: false },
        { id: 'd3-2', exercise: 'Pendulum Calf Raise (Lengthened Partials)', muscle: 'Calves', targetSets: 4, targetReps: '10-15', targetRir: '0-1', actualWeight: '', actualReps: '', done: false },
        { id: 'd3-3', exercise: 'Cable Crunch', muscle: 'Abs', targetSets: 3, targetReps: '12-15', targetRir: '1-2', actualWeight: '', actualReps: '', done: false },
      ],
    },
    4: {
      activeRest: defaultActiveRest(true),
      rows: [],
    },
    5: {
      activeRest: defaultActiveRest(false),
      rows: [
        { id: 'd5-1', exercise: 'Iliac Cable Row', muscle: 'Lower Lats', targetSets: 3, targetReps: '10-12', targetRir: '1', actualWeight: '', actualReps: '', done: false },
        { id: 'd5-2', exercise: 'Incline Cable Curl', muscle: 'Biceps', targetSets: 3, targetReps: '10-12', targetRir: '1', actualWeight: '', actualReps: '', done: false },
        { id: 'd5-3', exercise: 'Overhead Cable Tricep Extension', muscle: 'Triceps', targetSets: 3, targetReps: '10-15', targetRir: '1', actualWeight: '', actualReps: '', done: false },
      ],
    },
    6: {
      activeRest: defaultActiveRest(false),
      rows: [
        { id: 'd6-1', exercise: 'Flat Dumbbell Press', muscle: 'Chest', targetSets: 3, targetReps: '8-10', targetRir: '1-2', actualWeight: '', actualReps: '', done: false },
        { id: 'd6-2', exercise: 'Seated Lateral Raise Machine', muscle: 'Delts', targetSets: 4, targetReps: '12-15', targetRir: '0-1', actualWeight: '', actualReps: '', done: false },
        { id: 'd6-3', exercise: 'Tricep Pushdown', muscle: 'Triceps', targetSets: 3, targetReps: '8-12', targetRir: '1-2', actualWeight: '', actualReps: '', done: false },
      ],
    },
    7: {
      activeRest: defaultActiveRest(false),
      rows: [
        { id: 'd7-1', exercise: 'Leg Extension', muscle: 'Quads', targetSets: 3, targetReps: '10-15', targetRir: '1', actualWeight: '', actualReps: '', done: false },
        { id: 'd7-2', exercise: 'Seated Calf Raise', muscle: 'Calves', targetSets: 4, targetReps: '12-15', targetRir: '0-1', actualWeight: '', actualReps: '', done: false },
        { id: 'd7-3', exercise: 'Hammer Curl', muscle: 'Arms', targetSets: 3, targetReps: '10-12', targetRir: '1-2', actualWeight: '', actualReps: '', done: false },
      ],
    },
  };
  return presets[day];
};

const makeSeedPlansByClient = (clients: ClientSummary[]): PlansByClient => {
  const map: PlansByClient = {};
  for (const client of clients) {
    map[client.id] = {
      1: makeSeedDayPlan(1),
      2: makeSeedDayPlan(2),
      3: makeSeedDayPlan(3),
      4: makeSeedDayPlan(4),
      5: makeSeedDayPlan(5),
      6: makeSeedDayPlan(6),
      7: makeSeedDayPlan(7),
    };
  }
  return map;
};

const PLANS_KEY = 'mesotrack_coach_plans_by_day_v2';
const CLIENTS_KEY = 'mesotrack_coach_clients_v1';

export default function CoachWorkspacePage() {
  const [req, setReq] = useState<CoachRequest | null>(null);
  const [role, setRole] = useState<Role>('coach');
  const [clients, setClients] = useState<ClientSummary[]>(SEED_CLIENTS);
  const [selectedClientId, setSelectedClientId] = useState<string>('c1');
  const [activeDay, setActiveDay] = useState<DayNumber>(1);
  const [plansByClient, setPlansByClient] = useState<PlansByClient>(() => makeSeedPlansByClient(SEED_CLIENTS));
  const [newExercise, setNewExercise] = useState('');
  const [newMuscle, setNewMuscle] = useState('Delts');
  const [savedMsg, setSavedMsg] = useState('');
  const [showClientDietCalc, setShowClientDietCalc] = useState(false);
  const [calcProfilesByClient, setCalcProfilesByClient] = useState<Record<string, DietProfileInput>>({});

  useEffect(() => {
    const savedReq = getSavedCoachRequest();
    setReq(savedReq);
    try {
      const rawClients = localStorage.getItem(CLIENTS_KEY);
      const parsedClients: ClientSummary[] = rawClients ? JSON.parse(rawClients) : SEED_CLIENTS;
      setClients(parsedClients);

      const rawPlans = localStorage.getItem(PLANS_KEY);
      if (rawPlans) {
        setPlansByClient(JSON.parse(rawPlans));
      } else {
        setPlansByClient(makeSeedPlansByClient(parsedClients));
      }
    } catch {}
  }, []);

  const flash = (msg: string) => {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const activeClient = clients.find((c) => c.id === selectedClientId) ?? clients[0];
  const [checkInDayByClient, setCheckInDayByClient] = useState<Record<string, DayNumber>>({});
  const checkInDay: DayNumber = checkInDayByClient[activeClient.id] ?? 1;
  const currentDayPlan: DayPlan =
    plansByClient[activeClient.id]?.[activeDay] ?? makeSeedDayPlan(activeDay);
  const currentDayRows = currentDayPlan.rows;
  const currentRest = currentDayPlan.activeRest;
  const isCoach = role === 'coach';

  const persistDayPlan = (nextDayPlan: DayPlan, msg = `Day ${activeDay} saved`) => {
    const updated: PlansByClient = {
      ...plansByClient,
      [activeClient.id]: {
        ...(plansByClient[activeClient.id] ?? makeSeedPlansByClient([activeClient])[activeClient.id]),
        [activeDay]: nextDayPlan,
      },
    };
    setPlansByClient(updated);
    flash(msg);
    try {
      localStorage.setItem(PLANS_KEY, JSON.stringify(updated));
    } catch {}
  };

  const persistRows = (nextRows: PlanRow[], msg = `Day ${activeDay} saved`) => {
    persistDayPlan({ ...currentDayPlan, rows: nextRows }, msg);
  };

  const updateActiveRest = (patch: Partial<ActiveRestConfig>, msg = `Day ${activeDay} updated`) => {
    persistDayPlan({ ...currentDayPlan, activeRest: { ...currentRest, ...patch } }, msg);
  };

  const persistClients = (next: ClientSummary[], msg = 'Client updated') => {
    setClients(next);
    flash(msg);
    try {
      localStorage.setItem(CLIENTS_KEY, JSON.stringify(next));
    } catch {}
  };

  const activeCount = clients.filter((c) => c.status === 'active').length;
  const pendingCount = clients.filter((c) => c.status === 'pending').length;
  const avgCompliance =
    activeCount > 0
      ? Math.round(
          clients
            .filter((c) => c.status === 'active')
            .reduce((sum, c) => sum + c.compliance, 0) / activeCount
        )
      : 0;

  const addExercise = () => {
    const trimmed = newExercise.trim();
    if (!trimmed) return;
    persistRows(
      [
        ...currentDayRows,
        {
          id: `d${activeDay}-${Date.now()}`,
          exercise: trimmed,
          muscle: newMuscle,
          targetSets: 3,
          targetReps: '8-12',
          targetRir: '1-2',
          actualWeight: '',
          actualReps: '',
          done: false,
        },
      ],
      `Added to Day ${activeDay}`
    );
    setNewExercise('');
  };

  const acceptClient = (id: string) => {
    persistClients(
      clients.map((c) => (c.id === id ? { ...c, status: 'active', compliance: 100, lastCheckIn: 'Accepted just now' } : c)),
      'Client accepted into roster'
    );
    setSelectedClientId(id);
  };

  const updateClientNote = (note: string) => {
    persistClients(
      clients.map((c) => (c.id === activeClient.id ? { ...c, coachNote: note } : c)),
      'Coach note saved'
    );
  };

  function getClientCalcProfile(client: ClientSummary): DietProfileInput {
    if (calcProfilesByClient[client.id]) return calcProfilesByClient[client.id];
    const inferredGoal: DietGoal = /cut|fat loss/i.test(client.goal)
      ? 'cut'
      : /bulk|gain/i.test(client.goal)
        ? 'bulk'
        : 'maintain';
    return readStoredDietProfileForClient(client.id, inferredGoal);
  }

  function applyClientDietCalculator(nextProfile: DietProfileInput) {
    setCalcProfilesByClient((prev) => ({ ...prev, [activeClient.id]: nextProfile }));
    writeStoredDietProfileForClient(activeClient.id, nextProfile);
    const computed = computeNutritionTargets(nextProfile);
    setClients((prev) =>
      prev.map((c) =>
        c.id === activeClient.id
          ? {
              ...c,
              kcal: computed.calories,
              protein: computed.protein,
              carbs: computed.carbs,
              fat: computed.fat,
            }
          : c
      )
    );
    setSavedMsg(`Overrode ${activeClient.name}'s targets from Diet Calculator`);
  }

  const updateMacro = (field: 'kcal' | 'protein' | 'carbs' | 'fat', value: number) => {
    persistClients(
      clients.map((c) => (c.id === activeClient.id ? { ...c, [field]: value } : c)),
      'Macros updated'
    );
  };

  return (
    <main className="min-h-screen bg-[#0a0d0e] text-[#34d399] px-4 py-8 max-w-6xl mx-auto space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-500/35 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#34d399]">
              {isCoach ? 'Coach Portal · Architect' : 'Client View · Executor'}
            </span>
            {savedMsg && <span className="text-xs text-[#34d399]">✓ {savedMsg}</span>}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold mt-2 tracking-tight">
            {isCoach ? 'MesoTrack Coach Command Center' : `${activeClient.name} — Active Plan`}
          </h1>
          <p className="text-xs text-[#34d399] mt-1">
            {req
              ? `Assigned Coach: ${req.coachName} · ${req.clientName} (${req.daysPerWeek}d/wk)`
              : 'Previewing live RBAC portal — toggle role on the right to see both experiences'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-emerald-500/35 bg-[#050706] p-1 text-xs">
            <button
              type="button"
              onClick={() => setRole('coach')}
              className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                isCoach ? 'bg-[#050706] text-[#34d399]' : 'text-[#34d399] hover:text-[#34d399]'
              }`}
            >
              Coach View
            </button>
            <button
              type="button"
              onClick={() => setRole('client')}
              className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                !isCoach ? 'bg-emerald-500 text-black' : 'text-[#34d399] hover:text-[#34d399]'
              }`}
            >
              Client View
            </button>
          </div>
          <Link href="/app" className="text-xs px-3 py-2 rounded-lg border border-emerald-500/35 hover:border-emerald-500/35">
            ← App
          </Link>
          <Link href="/coaching" className="text-xs px-3 py-2 rounded-lg border border-emerald-500/35 text-[#34d399]">
            Marketplace
          </Link>
          {req && (
            <button
              type="button"
              onClick={() => {
                clearCoachRequest();
                setReq(null);
              }}
              className="text-xs px-3 py-2 rounded-lg border border-emerald-500/45 text-[#34d399]"
            >
              Clear
            </button>
          )}
        </div>
      </header>

      {isCoach && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-emerald-500/35 bg-[#111618] p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#34d399]">Active Clients</p>
            <p className="text-2xl font-bold text-[#34d399] mt-1">{activeCount}</p>
            </div>
          <div className="rounded-2xl border border-emerald-500/35 bg-[#111618] p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#34d399]">Pending Requests</p>
            <p className="text-2xl font-bold text-[#34d399] mt-1">{pendingCount}</p>
            </div>
          <div className="rounded-2xl border border-emerald-500/35 bg-[#111618] p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#34d399]">Avg. Compliance</p>
            <p className="text-2xl font-bold text-[#34d399] mt-1">{avgCompliance}%</p>
            </div>
          <div className="rounded-2xl border border-emerald-500/35 bg-[#111618] p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#34d399]">Est. Monthly Revenue</p>
            <p className="text-2xl font-bold text-[#34d399] mt-1">${activeCount * 120}</p>
            </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {isCoach && (
          <aside className="lg:col-span-4 space-y-3">
            <h2 className="text-xs uppercase tracking-widest text-[#34d399] font-semibold px-1">
              Client Roster ({clients.length})
            </h2>
            {clients.map((c) => {
              const selected = c.id === activeClient.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedClientId(c.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    selected
                      ? 'border-emerald-500/45 bg-[#050706]'
                      : 'border-emerald-500/35 bg-[#111618] hover:border-emerald-500/35'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-[#34d399]">{c.name}</p>
                      <p className="text-xs text-[#34d399] mt-0.5">{c.goal}</p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                        c.status === 'active'
                          ? 'bg-emerald-500/15 text-[#34d399] border border-emerald-500/35'
                          : 'bg-[#050706] text-[#34d399] border border-emerald-500/45'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-[#34d399]">
                    <span>{c.daysPerWeek} days/wk</span>
                    <span>{c.lastCheckIn}</span>
                  </div>

                  {c.status === 'pending' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        acceptClient(c.id);
                      }}
                      className="mt-3 w-full rounded-lg bg-emerald-500 py-1.5 text-xs font-semibold text-black hover:bg-[#34d399]"
                    >
                      Accept Request
                    </button>
                  )}
                </div>
              );
            })}
          </aside>
        )}

        <section className={`${isCoach ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-5`}>
          <div className="rounded-2xl border border-emerald-500/35 bg-[#111618] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#34d399]">Daily Nutrition Targets · {activeClient.name}</h2>
                <p className="text-xs text-[#34d399]">
                  {isCoach ? 'Edit prescribed targets — client sees them locked' : 'Prescribed by your coach'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isCoach && (
                  <button
                    type="button"
                    onClick={() => {
                      const synced = readStoredDietTargets();
                      if (!synced) return;
                      updateMacro('kcal', synced.calories);
                      updateMacro('protein', synced.protein);
                      updateMacro('carbs', synced.carbs);
                      updateMacro('fat', synced.fat);
                      setSavedMsg(`Synced ${activeClient.name}'s targets from Diet Calculator`);
                    }}
                    className="rounded-lg border border-emerald-500/45 bg-[#050706] px-2.5 py-1 text-[11px] font-semibold text-[#34d399] hover:bg-emerald-500/10 transition"
                  >
                    Sync Diet
                  </button>
                )}
                <span className="text-xs text-[#34d399] font-semibold">{activeClient.daysPerWeek}-day split</span>
              </div>
            </div>

            {isCoach && showClientDietCalc && (() => {
              const p = getClientCalcProfile(activeClient);
              const preview = computeNutritionTargets(p);
              return (
                <div className="rounded-xl border border-emerald-500/45 bg-[#050706] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#34d399]">
                      Client Intake Calculator · {activeClient.name}
                    </p>
                    <p className="text-[11px] text-[#34d399]">
                      TDEE {preview.tdee} kcal → {preview.calories} kcal
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                    <label className="text-[11px] text-[#34d399] space-y-1">
                      <span>Sex</span>
                      <select
                        value={p.sex}
                        onChange={(e) =>
                          applyClientDietCalculator({ ...p, sex: e.target.value as DietSex })
                        }
                        className="w-full rounded bg-[#050706] border border-emerald-500/45 px-2 py-1.5 text-xs text-[#34d399]"
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-[#34d399] space-y-1">
                      <span>Age</span>
                      <input
                        type="number"
                        value={p.age}
                        onChange={(e) =>
                          applyClientDietCalculator({ ...p, age: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded bg-[#050706] border border-emerald-500/45 px-2 py-1.5 text-xs text-[#34d399]"
                      />
                    </label>
                    <label className="text-[11px] text-[#34d399] space-y-1">
                      <span>Feet</span>
                      <input
                        type="number"
                        value={p.feet}
                        onChange={(e) =>
                          applyClientDietCalculator({ ...p, feet: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded bg-[#050706] border border-emerald-500/45 px-2 py-1.5 text-xs text-[#34d399]"
                      />
                    </label>
                    <label className="text-[11px] text-[#34d399] space-y-1">
                      <span>Inches</span>
                      <input
                        type="number"
                        value={p.inches}
                        onChange={(e) =>
                          applyClientDietCalculator({ ...p, inches: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded bg-[#050706] border border-emerald-500/45 px-2 py-1.5 text-xs text-[#34d399]"
                      />
                    </label>
                    <label className="text-[11px] text-[#34d399] space-y-1">
                      <span>Weight (kg)</span>
                      <input
                        type="number"
                        value={p.weightKg}
                        onChange={(e) =>
                          applyClientDietCalculator({ ...p, weightKg: Number(e.target.value) || 0 })
                        }
                        className="w-full rounded bg-[#050706] border border-emerald-500/45 px-2 py-1.5 text-xs text-[#34d399]"
                      />
                    </label>
                    <label className="text-[11px] text-[#34d399] space-y-1">
                      <span>Goal</span>
                      <select
                        value={p.goal}
                        onChange={(e) =>
                          applyClientDietCalculator({ ...p, goal: e.target.value as DietGoal })
                        }
                        className="w-full rounded bg-[#050706] border border-emerald-500/45 px-2 py-1.5 text-xs text-[#34d399]"
                      >
                        <option value="cut">Cut (-450)</option>
                        <option value="maintain">Maintain</option>
                        <option value="bulk">Bulk (+250)</option>
                      </select>
                    </label>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  ['kcal', 'Calories', 'kcal'],
                  ['protein', 'Protein', 'g'],
                  ['carbs', 'Carbs', 'g'],
                  ['fat', 'Fat', 'g'],
                ] as const
              ).map(([field, label, unit]) => (
                <div key={field} className="rounded-xl border border-emerald-500/35 bg-[#050706] p-3">
                  <p className="text-[11px] uppercase tracking-wider text-[#34d399]">{label}</p>
                  {isCoach ? (
                    <input
                      type="number"
                      value={activeClient[field]}
                      onChange={(e) => updateMacro(field, Number(e.target.value) || 0)}
                      className="mt-1 w-full rounded bg-[#050706] border border-emerald-500/45 px-2 py-1 text-sm font-bold text-[#34d399]"
                    />
                  ) : (
                    <p className="mt-1 text-lg font-bold text-[#34d399]">
                      {activeClient[field]} <span className="text-xs font-normal text-[#34d399]">{unit}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#34d399]">Coach Feedback Note</label>
              {isCoach ? (
                <textarea
                  rows={2}
                  value={activeClient.coachNote}
                  onChange={(e) => updateClientNote(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#050706] border border-emerald-500/35 px-3 py-2 text-xs text-[#34d399] focus:border-emerald-500/45 focus:outline-none"
                />
              ) : (
                <p className="mt-1 rounded-xl border border-emerald-500/35 bg-emerald-500/5 px-3 py-2 text-xs text-[#34d399]">
                  {activeClient.coachNote}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-500/35 bg-[#111618] p-5 space-y-4">
            {/* Day 1 – Day 7 selector */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-500/35">
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((day) => {
                  const active = day === activeDay;
                  const dp = plansByClient[activeClient.id]?.[day] ?? makeSeedDayPlan(day);
                  const isRest = dp.activeRest.enabled;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setActiveDay(day)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border flex items-center gap-1.5 ${
                        active
                          ? 'bg-emerald-500 text-black border-emerald-500/35'
                          : 'bg-[#050706] text-[#34d399] border-emerald-500/35 hover:border-emerald-500/35'
                      }`}
                    >
                      <span>Day {day}</span>
                      {isRest ? (
                        <span
                          style={{ backgroundColor: '#050706', borderColor: 'rgba(52, 211, 153, 0.45)', color: '#34d399' }}
                          className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-[#050706] text-[#34d399] border border-emerald-500/45"
                        >
                          Rest
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {isCoach && (
                <button
                  type="button"
                  onClick={() =>
                    updateActiveRest(
                      { enabled: !currentRest.enabled },
                      !currentRest.enabled
                        ? `Day ${activeDay} set to Active Rest Day`
                        : `Day ${activeDay} set to Training Day`
                    )
                  }
                  className={`text-xs px-3 py-1.5 rounded-lg font-semibold border transition ${
                    currentRest.enabled
                      ? 'bg-[#050706] border-emerald-500/45 text-[#34d399] hover:bg-[#050706]'
                      : 'bg-[#050706] border-emerald-500/35 text-[#34d399] hover:border-emerald-500/45 hover:text-[#34d399]'
                  }`}
                >
                  {currentRest.enabled ? '✓ Active Rest Day' : 'Set as Active Rest Day'}
                </button>
              )}
            </div>

            {/* Active Rest Day Cardio / Walking Card */}
            {currentRest.enabled && (
              <div className="rounded-2xl border border-emerald-500/45 bg-[#050706] p-4 space-y-4" style={{ backgroundColor: "#050706", borderColor: "rgba(52, 211, 153, 0.45)" }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#34d399]">
                      Active Rest Day · Cardio &amp; Walking
                    </p>
                    <p className="text-[11px] text-[#34d399] mt-0.5">
                      {isCoach
                        ? 'Choose a machine or walking style, pace, duration, and daily step goal.'
                        : 'Prescribed recovery cardio for today. Log when finished.'}
                    </p>
                  </div>
                  {!isCoach && (
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#34d399] cursor-pointer">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={currentRest.completed}
                        onClick={() =>
                          updateActiveRest(
                            { completed: !currentRest.completed },
                            !currentRest.completed ? 'Cardio / steps marked done' : 'Marked incomplete'
                          )
                        }
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          currentRest.completed
                            ? 'border-[#34d399] bg-[#10b981] text-[#050706]'
                            : 'border-emerald-500/45 bg-white text-transparent'
                        }`}
                      >
                        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M3.2 8.4l3 3 6.6-6.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                      Cardio / Steps Completed
                    </label>
                  )}
                </div>

                {isCoach ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] uppercase tracking-wider text-[#34d399]">
                        Activity / Machine
                      </label>
                      <select
                        value={currentRest.machine}
                        onChange={(e) => updateActiveRest({ machine: e.target.value })}
                        className="rounded-lg bg-[#050706] border border-emerald-500/45 px-2.5 py-1.5 text-xs text-[#34d399]"
                      >
                        {CARDIO_MACHINES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] uppercase tracking-wider text-[#34d399]">
                        Pace / Walking Style
                      </label>
                      <select
                        value={currentRest.pace}
                        onChange={(e) => updateActiveRest({ pace: e.target.value })}
                        className="rounded-lg bg-[#050706] border border-emerald-500/45 px-2.5 py-1.5 text-xs text-[#34d399]"
                      >
                        {CARDIO_PACES.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] uppercase tracking-wider text-[#34d399]">
                        Duration / Target
                      </label>
                      <input
                        value={currentRest.duration}
                        placeholder="e.g. 30 min"
                        onChange={(e) => updateActiveRest({ duration: e.target.value })}
                        className="rounded-lg bg-[#050706] border border-emerald-500/45 px-2.5 py-1.5 text-xs text-[#34d399]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] uppercase tracking-wider text-[#34d399]">
                        Daily Step Goal
                      </label>
                      <input
                        value={currentRest.stepGoal}
                        placeholder="e.g. 8,000 steps"
                        onChange={(e) => updateActiveRest({ stepGoal: e.target.value })}
                        className="rounded-lg bg-[#050706] border border-emerald-500/45 px-2.5 py-1.5 text-xs text-[#34d399]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-xl border border-emerald-500/35 bg-[#050706] p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-[#34d399]">Activity</p>
                      <p className="font-semibold text-[#34d399] mt-0.5">{currentRest.machine}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/35 bg-[#050706] p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-[#34d399]">Pace</p>
                      <p className="font-semibold text-[#34d399] mt-0.5">{currentRest.pace}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/35 bg-[#050706] p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-[#34d399]">Duration</p>
                      <p className="font-semibold text-[#34d399] mt-0.5">{currentRest.duration}</p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/35 bg-[#050706] p-2.5">
                      <p className="text-[10px] uppercase tracking-wider text-[#34d399]">Step Goal</p>
                      <p className="font-semibold text-[#34d399] mt-0.5">{currentRest.stepGoal}</p>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-[#34d399]">
                      Focus / Recovery Note
                    </label>
                    {isCoach ? (
                      <input
                        value={currentRest.focusNote}
                        onChange={(e) => updateActiveRest({ focusNote: e.target.value })}
                        placeholder="e.g. Light recovery, stretch hips, avoid going to failure"
                        className="mt-1 w-full rounded-lg bg-[#050706] border border-emerald-500/35 px-2.5 py-1.5 text-xs text-[#34d399]"
                      />
                    ) : (
                      <p className="mt-1 rounded-lg border border-emerald-500/45 bg-[#050706] px-2.5 py-1.5 text-xs text-[#34d399]">
                        {currentRest.focusNote || 'Take it light today and focus on recovery.'}
                      </p>
                    )}
                  </div>
                  {!isCoach && (
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-[#34d399]">
                        Your Actual Time / Steps
                      </label>
                      <input
                        value={currentRest.actualLog}
                        onChange={(e) => updateActiveRest({ actualLog: e.target.value })}
                        placeholder="e.g. 25 min · 9,200 steps"
                        className="mt-1 w-full rounded-lg bg-[#050706] border border-emerald-500/35 px-2.5 py-1.5 text-xs text-[#34d399]"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Make-Up / Missed Exercises header when on Active Rest Day */}
            {currentRest.enabled && (
              <div className="flex items-center justify-between pt-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#34d399]">
                  Optional Make-Up / Missed Exercises
                </p>
                <span className="text-[11px] text-[#34d399]">
                  {currentDayRows.length === 0 ? 'None added' : `${currentDayRows.length} assigned`}
                </span>
              </div>
            )}

            {isCoach && (
              <div className="flex flex-wrap gap-2 pb-3 border-b border-emerald-500/35">
                <input
                  value={newExercise}
                  onChange={(e) => setNewExercise(e.target.value)}
                  placeholder={
                    currentRest.enabled
                      ? `Add missed exercise to Day ${activeDay} (optional)`
                      : `Add exercise to Day ${activeDay} (e.g. Cable Lateral Raise)`
                  }
                  className="flex-1 min-w-[200px] rounded-lg bg-[#050706] border border-emerald-500/35 px-3 py-2 text-sm"
                />
                <select
                  value={newMuscle}
                  onChange={(e) => setNewMuscle(e.target.value)}
                  className="rounded-lg bg-[#050706] border border-emerald-500/35 px-3 py-2 text-xs text-[#34d399]"
                >
                  <option value="Chest">Chest</option>
                  <option value="Back">Back</option>
                  <option value="Delts">Delts</option>
                  <option value="Arms">Arms</option>
                  <option value="Legs">Legs</option>
                  <option value="Calves">Calves</option>
                  <option value="Cardio">Cardio</option>
                </select>
                <button
                  type="button"
                  onClick={addExercise}
                  className="px-4 py-2 rounded-lg bg-[#050706] text-black font-semibold text-sm hover:bg-[#050706]"
                >
                  + Add
                </button>
                <button
                  type="button"
                  onClick={() => persistDayPlan(makeSeedDayPlan(activeDay), `Day ${activeDay} reset`)}
                  className="px-3 py-2 rounded-lg border border-emerald-500/35 text-xs text-[#34d399]"
                >
                  Reset Day
                </button>
              </div>
            )}

            {currentDayRows.length > 0 && (
              <>
                <div className="hidden sm:grid grid-cols-12 gap-2 px-3 text-[11px] uppercase tracking-wider text-[#34d399]">
                  <span className="col-span-1">Done</span>
                  <span className="col-span-4">Exercise</span>
                  <span className="col-span-3">Prescribed (Coach)</span>
                  <span className="col-span-4">{isCoach ? 'Manage' : 'Log Actual (kg / reps)'}</span>
                </div>

                <div className="space-y-2">
                  {currentDayRows.map((r, i) => (
                    <div
                      key={r.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-emerald-500/35 bg-[#050706] p-3 text-sm"
                    >
                      <div className="sm:col-span-1 flex items-center gap-2">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={r.done}
                          disabled={isCoach}
                          onClick={() =>
                            persistRows(
                              currentDayRows.map((x, j) => (j === i ? { ...x, done: !x.done } : x)),
                              'Checkmark saved'
                            )
                          }
                          className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors disabled:opacity-40 ${
                            r.done
                              ? 'border-[#34d399] bg-[#10b981] text-[#050706]'
                              : 'border-emerald-500/45 bg-white text-transparent'
                          }`}
                        >
                          <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M3.2 8.4l3 3 6.6-6.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>

                      <div className="sm:col-span-4">
                        <p className={`font-medium ${r.done && !isCoach ? 'line-through text-[#34d399]' : 'text-[#34d399]'}`}>
                          {r.exercise}
                        </p>
                        <p className="text-[11px] text-[#34d399]">{r.muscle}</p>
                      </div>

                      {isCoach ? (
                        <div className="sm:col-span-3 flex gap-1.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] uppercase tracking-wider text-[#34d399]">Sets</span>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={r.targetSets}
                              onChange={(e) =>
                                persistRows(
                                  currentDayRows.map((x, j) =>
                                    j === i ? { ...x, targetSets: Number(e.target.value) || 1 } : x
                                  )
                                )
                              }
                              className="w-12 rounded bg-[#050706] border border-emerald-500/45 px-1.5 py-1 text-xs"
                            />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] uppercase tracking-wider text-[#34d399]">Rep Range</span>
                            <input
                              value={r.targetReps}
                              onChange={(e) =>
                                persistRows(
                                  currentDayRows.map((x, j) => (j === i ? { ...x, targetReps: e.target.value } : x))
                                )
                              }
                              className="w-16 rounded bg-[#050706] border border-emerald-500/45 px-1.5 py-1 text-xs"
                            />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] uppercase tracking-wider text-[#34d399]">RIR</span>
                            <input
                              value={r.targetRir}
                              onChange={(e) =>
                                persistRows(
                                  currentDayRows.map((x, j) => (j === i ? { ...x, targetRir: e.target.value } : x))
                                )
                              }
                              className="w-12 rounded bg-[#050706] border border-emerald-500/45 px-1.5 py-1 text-xs"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="sm:col-span-3 text-xs text-[#34d399]">
                          {r.targetSets} × {r.targetReps}{' '}
                          <span className="text-[#34d399]">· RIR {r.targetRir}</span>
                        </div>
                      )}

                      {isCoach ? (
                        <div className="sm:col-span-4 flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              persistRows(
                                currentDayRows.filter((_, j) => j !== i),
                                'Exercise removed'
                              )
                            }
                            className="text-xs text-[#34d399] hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="sm:col-span-4 flex gap-2">
                          <input
                            value={r.actualWeight}
                            placeholder="kg"
                            onChange={(e) =>
                              persistRows(
                                currentDayRows.map((x, j) => (j === i ? { ...x, actualWeight: e.target.value } : x))
                              )
                            }
                            className="w-1/2 rounded bg-[#050706] border border-emerald-500/35 px-2 py-1 text-xs"
                          />
                          <input
                            value={r.actualReps}
                            placeholder="reps"
                            onChange={(e) =>
                              persistRows(
                                currentDayRows.map((x, j) => (j === i ? { ...x, actualReps: e.target.value } : x))
                              )
                            }
                            className="w-1/2 rounded bg-[#050706] border border-emerald-500/35 px-2 py-1 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            {currentDayRows.length === 0 && !currentRest.enabled && (
              <p className="text-xs text-[#34d399] text-center py-6">
                No exercises assigned to Day {activeDay} yet.
              </p>
            )}
          </div>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-500/35 bg-[#050706] px-4 py-3">
        <div className="text-xs text-[#34d399]">
          {activeDay === checkInDay ? (
            <span className="font-semibold text-[#34d399]">Day {activeDay} is Check-In Day</span>
          ) : (
            <span>Fasted Check-In (Scheduled: Day {checkInDay})</span>
          )}
        </div>
        <FastedCheckIn
          compactButton
          buttonLabel={activeDay === checkInDay ? `Day ${activeDay} Check-In` : 'Open Check-In'}
          clientId={activeClient.id}
          clientName={activeClient.name}
          isCoach={isCoach}
          activeDay={activeDay}
          checkInDay={checkInDay}
          onCheckInDayChange={(day) =>
            setCheckInDayByClient((prev) => ({ ...prev, [activeClient.id]: day }))
          }
        />
      </div>
        </section>
      </div>
    </main>
  );
}

