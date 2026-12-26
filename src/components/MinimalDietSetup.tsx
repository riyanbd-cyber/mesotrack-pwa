'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  DEFAULT_ONBOARDING_PROFILE,
  readOnboardingProfile,
  writeOnboardingProfile,
  type OnboardingActivity,
  type OnboardingGoal,
  type OnboardingSex,
  type SavedOnboardingProfile,
} from '@/lib/onboarding-profile';

const STEPS = ['Body', 'Goal', 'Targets', 'Meals'] as const;
const r10 = (n: number) => Math.round(n / 10) * 10;
export default function MinimalDietSetup() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [step, setStep] = useState(0);
  const [p, setP] = useState<SavedOnboardingProfile>(DEFAULT_ONBOARDING_PROFILE);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const t = localStorage.getItem('meso_theme');
    if (t === 'light' || t === 'dark') setTheme(t);
    setP(readOnboardingProfile());
  }, []);

  const toggle = () =>
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('meso_theme', next);
      return next;
    });

  const upd = <K extends keyof SavedOnboardingProfile>(k: K, v: SavedOnboardingProfile[K]) => {
    setSaved(false);
    setP((prev) => {
      const next = { ...prev, [k]: v };
      writeOnboardingProfile(next);
      return next;
    });
  };

  const plan = useMemo(() => {
    const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 145 + (p.sex === 'Female' ? -161 : 5);
    const tdee = bmr * (p.activity === 'Lightly' ? 1.375 : p.activity === 'Moderately' ? 1.55 : 1.725);
    const gc: Record<OnboardingGoal, number> = { Lose: r10(tdee - 400), Maintain: r10(tdee), Gain: r10(tdee + 250) };
    const cal = gc[p.goal];
    const pro = Math.round(p.weightKg * 2.1);
    const fat = Math.max(45, Math.round((cal * 0.25) / 9));
    const carb = Math.max(80, Math.round((cal - pro * 4 - fat * 9) / 4));
    const hIn = p.heightCm / 2.54;
    const w = Math.max(p.waistIn, p.neckIn + 1);
    const bf = p.sex === 'Female'
      ? 495 / (1.29579 - 0.35004 * Math.log10(w + 36 - p.neckIn) + 0.221 * Math.log10(hIn)) - 450
      : 495 / (1.0324 - 0.19077 * Math.log10(w - p.neckIn) + 0.15456 * Math.log10(hIn)) - 450;
    return { bmr: r10(bmr), tdee: r10(tdee), bf: Math.max(4, Math.min(45, Number(bf.toFixed(1)))), gc, cal, pro, carb, fat };
  }, [p]);
  const d = theme === 'dark';
  const shell = d ? 'bg-[#070A09] text-[#34d399]' : 'bg-[#F3F6F4] text-[#050706]';
  const card = d ? 'bg-[#121715] border-emerald-500/35' : 'bg-[#050706] border-emerald-500/35 shadow-sm';
  const muted = d ? 'text-[#34d399]' : 'text-[#34d399]';
  const cta = d ? 'bg-[#22C55E] text-[#052E16]' : 'bg-[#16A34A] text-[#34d399]';
  const pill = d ? 'bg-[#050706] text-[#34d399]' : 'bg-[#050706] text-[#050706] shadow-xs';
  const seg = d ? 'bg-[#050706]' : 'bg-slate-200/80';
  const fields = [
    { k: 'heightCm', l: 'Height', u: 'cm', min: 140, max: 215 },
    { k: 'weightKg', l: 'Weight', u: 'kg', min: 40, max: 140 },
    { k: 'waistIn', l: 'Navel Waist', u: 'in', min: 22, max: 56 },
    { k: 'neckIn', l: 'Neck', u: 'in', min: 10, max: 28 },
  ] as const;

  return (
    <div className={`min-h-screen px-4 py-6 ${shell}`}>
      <div className={`mx-auto flex min-h-[82vh] w-full max-w-[460px] flex-col justify-between rounded-[34px] border p-6 ${card}`}>
        <div>
          <div className="flex items-center justify-between gap-2">
            <Link href="/onboarding" className="rounded-full border border-current/15 px-3 py-1.5 text-xs">‹ Onboarding</Link>
            <div className="flex gap-1">{STEPS.map((l, i) => <button key={l} type="button" onClick={() => setStep(i)} className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold ${step === i ? cta : muted}`}>{l}</button>)}</div>
            <button type="button" onClick={toggle} className="cursor-pointer rounded-full border border-emerald-500/35 px-3 py-1.5 text-xs font-semibold">{d ? 'Light' : 'Dark'}</button>
          </div>
          {step === 0 && (
            <div className="mt-8 space-y-5">
              <h1 className="text-[28px] font-bold">Diet Setup</h1>
              <div className={`divide-y rounded-2xl border ${card}`}>
                <div className="flex items-center justify-between px-4 py-3 text-sm"><span className={muted}>Sex</span><div className="flex gap-1.5">{(['Male', 'Female', 'Other'] as OnboardingSex[]).map((s) => <button key={s} type="button" onClick={() => upd('sex', s)} className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold ${p.sex === s ? cta : muted}`}>{s}</button>)}</div></div>
                {fields.map((f) => <div key={f.k} className="flex items-center justify-between px-4 py-3 text-sm"><span className={muted}>{f.l}</span><div className="flex items-center gap-3"><button type="button" onClick={() => upd(f.k, Math.max(f.min, p[f.k] - 1))} className="h-7 w-7 cursor-pointer rounded-full border border-current/20">−</button><span className="w-16 text-center font-semibold tabular-nums">{p[f.k]} {f.u}</span><button type="button" onClick={() => upd(f.k, Math.min(f.max, p[f.k] + 1))} className="h-7 w-7 cursor-pointer rounded-full border border-current/20">+</button></div></div>)}
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-center text-xs"><div className={`rounded-2xl border p-3 ${card}`}><div className={muted}>Navy BF%</div><div className="mt-0.5 text-base font-bold">{plan.bf}%</div></div><div className={`rounded-2xl border p-3 ${card}`}><div className={muted}>BMR</div><div className="mt-0.5 text-base font-bold">{plan.bmr}</div></div><div className={`rounded-2xl border p-3 ${card}`}><div className={muted}>TDEE</div><div className="mt-0.5 text-base font-bold">{plan.tdee}</div></div></div>
            </div>
          )}
          {step === 1 && (
            <div className="mt-8 space-y-6">
              <h1 className="text-[28px] font-bold">Your Goal</h1>
              <div className={`grid grid-cols-3 rounded-xl p-1 text-xs font-semibold ${seg}`}>{(['Lose', 'Maintain', 'Gain'] as OnboardingGoal[]).map((g) => <button key={g} type="button" onClick={() => upd('goal', g)} className={`cursor-pointer rounded-lg py-2 ${p.goal === g ? pill : muted}`}>{g}</button>)}</div>
              <div className="grid grid-cols-3 divide-x text-center">{(['Lose', 'Maintain', 'Gain'] as OnboardingGoal[]).map((g) => <button key={g} type="button" onClick={() => upd('goal', g)} className="cursor-pointer px-1 py-1"><div className={`text-xl font-bold tabular-nums ${p.goal === g ? 'opacity-100' : 'opacity-45'}`}>{plan.gc[g].toLocaleString()}</div><div className={`text-[11px] ${muted}`}>kcal/day</div></button>)}</div>
              <div className={`grid grid-cols-3 rounded-xl p-1 text-xs font-semibold ${seg}`}>{(['Lightly', 'Moderately', 'Highly'] as OnboardingActivity[]).map((a) => <button key={a} type="button" onClick={() => upd('activity', a)} className={`cursor-pointer rounded-lg py-2 ${p.activity === a ? pill : muted}`}>{a}</button>)}</div>
            </div>
          )}
          {step === 2 && (
            <div className="mt-8 space-y-5">
              <h1 className="text-[28px] font-bold">Daily Targets</h1>
              <div className="grid grid-cols-3 gap-3 text-center"><div className={`rounded-2xl border p-4 ${card}`}><div className={`text-xs ${muted}`}>Protein</div><div className="mt-1 text-2xl font-bold">{plan.pro}g</div></div><div className={`rounded-2xl border p-4 ${card}`}><div className={`text-xs ${muted}`}>Carbs</div><div className="mt-1 text-2xl font-bold">{plan.carb}g</div></div><div className={`rounded-2xl border p-4 ${card}`}><div className={`text-xs ${muted}`}>Fats</div><div className="mt-1 text-2xl font-bold">{plan.fat}g</div></div></div>
            </div>
          )}
          {step === 3 && (
            <div className="mt-8 space-y-4">
              <h1 className="text-[28px] font-bold">Meal Cadence</h1>
              <div className={`divide-y rounded-2xl border ${card}`}>{['Oats + eggs', 'Chicken + rice', 'Pre/post carbs', 'Fish + greens'].map((n, i) => <div key={n} className="px-4 py-3 text-sm">Meal {i + 1} · <span className={muted}>{n}</span></div>)}</div>
              {saved && <div className="text-center text-xs font-semibold text-emerald-500">Saved.</div>}
            </div>
          )}
        </div>
        <div className="mt-8 flex gap-3">{step < 3 ? <button type="button" onClick={() => setStep((s) => s + 1)} className={`w-full cursor-pointer rounded-full py-3.5 text-sm font-semibold ${cta}`}>Continue</button> : <><button type="button" onClick={() => { writeOnboardingProfile(p); setSaved(true); }} className={`flex-1 cursor-pointer rounded-full py-3.5 text-sm font-semibold ${cta}`}>Save Plan</button><Link href="/app/workout" className="rounded-full border border-current/20 px-5 py-3.5 text-sm font-semibold">Workout</Link></>}</div>
      </div>
    </div>
  );
}
