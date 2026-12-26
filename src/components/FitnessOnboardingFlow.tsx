'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

type ThemeMode = 'dark' | 'light';
type SexOption = 'Male' | 'Female' | 'Other';
type ActivityTier = 'Lightly' | 'Moderately' | 'Highly';
type GoalType = 'Lose' | 'Maintain' | 'Gain';
type BottomTab = 'Summary' | 'Meso+' | 'Workout' | 'Coach';

interface WheelPickerProps<T extends string | number> {
  options: readonly T[];
  value: T;
  onChange: (val: T) => void;
  format?: (val: T) => string;
  isDark: boolean;
  ariaLabel: string;
}

function WheelPicker<T extends string | number>({
  options,
  value,
  onChange,
  format = (v) => String(v),
  isDark,
  ariaLabel,
}: WheelPickerProps<T>) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const itemHeight = 36;

  useEffect(() => {
    const idx = options.indexOf(value);
    if (idx >= 0 && listRef.current) {
      listRef.current.scrollTop = idx * itemHeight;
    }
  }, [options, value]);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollTop / itemHeight);
    const clamped = Math.max(0, Math.min(options.length - 1, idx));
    if (options[clamped] !== value) {
      onChange(options[clamped]);
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-[320px] py-2">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-2 top-1/2 z-10 h-9 -translate-y-1/2 rounded-xl border ${
          isDark
            ? 'border-emerald-500/35 bg-[#050706]]'
            : 'border-emerald-500/35 bg-emerald-500/[0.08]'
        }`}
      />
      <div
        ref={listRef}
        role="listbox"
        aria-label={ariaLabel}
        onScroll={handleScroll}
        className="h-[180px] snap-y snap-mandatory overflow-y-auto px-4 py-[72px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {options.map((opt) => {
          const active = opt === value;
          return (
            <button
              key={String(opt)}
              type="button"
              onClick={() => {
                onChange(opt);
                const idx = options.indexOf(opt);
                listRef.current?.scrollTo({
                  top: idx * itemHeight,
                  behavior: 'smooth',
                });
              }}
              className={`flex h-9 w-full snap-center cursor-pointer items-center justify-center text-[17px] transition-all ${
                active
                  ? isDark
                    ? 'scale-105 font-semibold text-[#34d399]'
                    : 'scale-105 font-semibold text-[#050706]'
                  : isDark
                    ? 'text-[#34d399]'
                    : 'text-[#34d399]'
              }`}
            >
              {format(opt)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const DOB_OPTIONS = [
  '19 Aug, 1997',
  '02 Jan, 2000',
  '14 May, 1998',
  '22 Oct, 1995',
  '09 Mar, 2001',
] as const;
const SEX_OPTIONS = ['Male', 'Female', 'Other'] as const;
const HEIGHT_CM = Array.from({ length: 56 }, (_, i) => 150 + i); // 150–205 cm
const WEIGHT_KG = Array.from({ length: 86 }, (_, i) => 45 + i); // 45–130 kg
const WAIST_IN = Array.from({ length: 31 }, (_, i) => 24 + i); // 24–54 in
const NECK_IN = Array.from({ length: 17 }, (_, i) => 11 + i); // 11–27 in

type ExpandedField = 'dob' | 'sex' | 'height' | 'weight' | 'waist' | 'neck' | null;

export default function FitnessOnboardingFlow() {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [step, setStep] = useState<number>(0); // 0..5
  const [expanded, setExpanded] = useState<ExpandedField>('height');

  const [dob, setDob] = useState<string>('19 Aug, 1997');
  const [sex, setSex] = useState<SexOption>('Male');
  const [heightCm, setHeightCm] = useState<number>(170);
  const [weightKg, setWeightKg] = useState<number>(75);
  const [waistIn, setWaistIn] = useState<number>(35);
  const [neckIn, setNeckIn] = useState<number>(15);

  const [activity, setActivity] = useState<ActivityTier>('Moderately');
  const [goal, setGoal] = useState<GoalType>('Lose');
  const [bottomTab, setBottomTab] = useState<BottomTab>('Summary');

  useEffect(() => {
    const saved = window.localStorage.getItem('meso_theme') as ThemeMode | null;
    if (saved === 'light' || saved === 'dark') {
      setTheme(saved);
    }
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      window.localStorage.setItem('meso_theme', next);
      return next;
    });
  };

  const isDark = theme === 'dark';

  const metrics = useMemo(() => {
    const heightIn = heightCm / 2.54;
    const age = 29;
    const sexOffset = sex === 'Female' ? -161 : 5;
    const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset);
    const mult = activity === 'Lightly' ? 1.375 : activity === 'Moderately' ? 1.55 : 1.725;
    const tdee = Math.round(bmr * mult);

    const safeWaist = Math.max(waistIn, neckIn + 1);
    const navyBf =
      sex === 'Female'
        ? 495 /
            (1.29579 -
              0.35004 * Math.log10(safeWaist + 36 - neckIn) +
              0.221 * Math.log10(heightIn)) -
          450
        : 495 /
            (1.0324 -
              0.19077 * Math.log10(safeWaist - neckIn) +
              0.15456 * Math.log10(heightIn)) -
          450;

    const round10 = (v: number) => Math.round(v / 10) * 10;
    const goalCalories: Record<GoalType, number> = {
      Lose: round10(tdee - 400),
      Maintain: round10(tdee),
      Gain: round10(tdee + 250),
    };
    return {
      bmr,
      tdee,
      bf: Math.max(4, Math.min(45, Number(navyBf.toFixed(1)))),
      goalCalories,
    };
  }, [activity, heightCm, neckIn, sex, waistIn, weightKg]);

  const shellClass = isDark
    ? 'bg-[#070A09] text-[#34d399]'
    : 'bg-[#F3F6F4] text-[#050706]';
  const cardClass = isDark
    ? 'bg-[#121715] border-emerald-500/35'
    : 'bg-[#050706] border-emerald-500/35 shadow-sm';
  const mutedClass = isDark ? 'text-[#34d399]' : 'text-[#34d399]';
  const ctaClass = isDark
    ? 'bg-[#22C55E] text-[#052E16] hover:bg-[#34D399]'
    : 'bg-[#16A34A] text-[#34d399] hover:bg-[#15803D]';

  return (
    <div className={`min-h-screen px-4 py-6 transition-colors ${shellClass}`}>
      <div className="mx-auto flex min-h-[84vh] w-full max-w-[430px] flex-col justify-between rounded-[36px] border p-5 transition-colors ${cardClass}">
        {/* Top bar: Back / Home + Step dots + Light/Dark toggle */}
        <div className="flex items-center justify-between gap-2">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              aria-label="Back"
              className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border text-base ${
                isDark
                  ? 'border-emerald-500/35 bg-[#050706] text-[#34d399]'
                  : 'border-emerald-500/35 bg-slate-100 text-[#34d399]'
              }`}
            >
              ‹
            </button>
          ) : (
            <Link
              href="/"
              className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                isDark
                  ? 'border-emerald-500/35 text-[#34d399] hover:bg-[#050706]'
                  : 'border-emerald-500/35 text-[#34d399] hover:bg-slate-100'
              }`}
            >
              Website
            </Link>
          )}

          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Step ${idx + 1}`}
                className={`h-1.5 cursor-pointer rounded-full transition-all ${
                  step === idx
                    ? isDark
                      ? 'w-5 bg-[#22C55E]'
                      : 'w-5 bg-[#16A34A]'
                    : isDark
                      ? 'w-1.5 bg-[#050706]'
                      : 'w-1.5 bg-slate-300'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold ${
              isDark
                ? 'border-emerald-500/35 bg-emerald-500/15 text-[#34d399]'
                : 'border-emerald-500/35 bg-emerald-50 text-[#34d399]'
            }`}
          >
            {isDark ? 'Light' : 'Dark'}
          </button>
        </div>

        {/* Step 0: Welcome */}
        {step === 0 && (
          <div className="my-auto py-8">
            <h1 className="text-[30px] font-bold tracking-tight">
              Welcome to Meso &amp; Diet
            </h1>
            <div className="mt-7 space-y-5">
              {[
                { badge: '◎', title: 'See Your Macros & Rings', desc: 'Track protein, carbs, calories, and daily check-in streaks.' },
                { badge: '⚡', title: 'Track Mesocycles', desc: 'Log working sets, RIR, drop sets, and custom rest timers.' },
                { badge: '🏋️', title: 'Train With Meso & Diet+', desc: 'Structured blocks built for hypertrophy and gym-floor clarity.' },
                { badge: '🤝', title: 'Share With Your Coach', desc: 'Sync fasted weigh-ins, navel waist, and weekly adjustments.' },
              ].map((row) => (
                <div key={row.title} className="flex items-start gap-3.5">
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      isDark
                        ? 'bg-[#22C55E]/15 text-[#34D399]'
                        : 'bg-[#050706] text-[#15803D]'
                    }`}
                  >
                    {row.badge}
                  </span>
                  <div>
                    <div className="text-[15px] font-semibold">{row.title}</div>
                    <p className={`mt-0.5 text-sm leading-snug ${mutedClass}`}>
                      {row.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 1: Personalise Stats + Tape Wheels */}
        {step === 1 && (
          <div className="my-auto py-5">
            <h1 className="text-[26px] font-bold tracking-tight">
              Personalise Body &amp; Tape
            </h1>
            <p className={`mt-1.5 text-sm leading-relaxed ${mutedClass}`}>
              Powers Mifflin-St Jeor BMR and U.S. Navy tape body-fat estimates.
              Fasted morning measurements work best.
            </p>

            <div
              className={`mt-5 divide-y rounded-2xl border ${
                isDark
                  ? 'border-emerald-500/35 border-emerald-500/35 bg-black/30'
                  : 'border-emerald-500/35 border-emerald-500/35 bg-slate-50'
              }`}
            >
              {(
                [
                  { id: 'dob', label: 'Date of Birth', val: dob },
                  { id: 'sex', label: 'Sex', val: sex },
                  { id: 'height', label: 'Height', val: `${heightCm} cm` },
                  { id: 'weight', label: 'Weight', val: `${weightKg} kg` },
                  { id: 'waist', label: 'Navel Waist', val: `${waistIn} in` },
                  { id: 'neck', label: 'Neck', val: `${neckIn} in` },
                ] as const
              ).map((item) => {
                const isOpen = expanded === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : item.id)}
                      className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-sm"
                    >
                      <span className="font-medium">{item.label}</span>
                      <span
                        className={
                          isDark ? 'text-[#34D399]' : 'text-[#15803D] font-medium'
                        }
                      >
                        {item.val}
                      </span>
                    </button>
                    {isOpen && item.id === 'dob' && (
                      <WheelPicker
                        ariaLabel="Date of Birth"
                        options={DOB_OPTIONS}
                        value={dob}
                        onChange={setDob}
                        isDark={isDark}
                      />
                    )}
                    {isOpen && item.id === 'sex' && (
                      <WheelPicker
                        ariaLabel="Sex"
                        options={SEX_OPTIONS}
                        value={sex}
                        onChange={setSex}
                        isDark={isDark}
                      />
                    )}
                    {isOpen && item.id === 'height' && (
                      <WheelPicker
                        ariaLabel="Height in cm"
                        options={HEIGHT_CM}
                        value={heightCm}
                        onChange={setHeightCm}
                        format={(v) => `${v} cm`}
                        isDark={isDark}
                      />
                    )}
                    {isOpen && item.id === 'weight' && (
                      <WheelPicker
                        ariaLabel="Weight in kg"
                        options={WEIGHT_KG}
                        value={weightKg}
                        onChange={setWeightKg}
                        format={(v) => `${v} kg`}
                        isDark={isDark}
                      />
                    )}
                    {isOpen && item.id === 'waist' && (
                      <WheelPicker
                        ariaLabel="Navel waist in inches"
                        options={WAIST_IN}
                        value={waistIn}
                        onChange={setWaistIn}
                        format={(v) => `${v} in`}
                        isDark={isDark}
                      />
                    )}
                    {isOpen && item.id === 'neck' && (
                      <WheelPicker
                        ariaLabel="Neck in inches"
                        options={NECK_IN}
                        value={neckIn}
                        onChange={setNeckIn}
                        format={(v) => `${v} in`}
                        isDark={isDark}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
              <div className={`rounded-xl border p-2.5 ${cardClass}`}>
                <div className={mutedClass}>Navy BF%</div>
                <div className="mt-0.5 text-sm font-bold">{metrics.bf}%</div>
              </div>
              <div className={`rounded-xl border p-2.5 ${cardClass}`}>
                <div className={mutedClass}>BMR</div>
                <div className="mt-0.5 text-sm font-bold">{metrics.bmr}</div>
              </div>
              <div className={`rounded-xl border p-2.5 ${cardClass}`}>
                <div className={mutedClass}>TDEE</div>
                <div className="mt-0.5 text-sm font-bold">{metrics.tdee}</div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Your Goal */}
        {step === 2 && (
          <div className="my-auto py-8">
            <h1 className="text-[28px] font-bold tracking-tight">Your Goal</h1>
            <p className={`mt-1.5 text-sm ${mutedClass}`}>
              Choose what you want to focus on right now.
            </p>

            <div
              className={`mt-8 grid grid-cols-3 rounded-xl p-1 text-xs font-semibold ${
                isDark ? 'bg-[#050706]' : 'bg-slate-200/80'
              }`}
            >
              {(['Lose', 'Maintain', 'Gain'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setGoal(option)}
                  className={`cursor-pointer rounded-lg py-2 transition ${
                    goal === option
                      ? isDark
                        ? 'bg-[#050706] text-[#34d399]'
                        : 'bg-[#050706] text-[#050706] shadow-xs'
                      : mutedClass
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-3 divide-x text-center">
              {(['Lose', 'Maintain', 'Gain'] as const).map((option) => {
                const active = goal === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setGoal(option)}
                    className={`cursor-pointer px-1 py-1 transition ${
                      isDark ? 'border-emerald-500/35 border-emerald-500/35' : 'border-emerald-500/35 border-emerald-500/35'
                    }`}
                  >
                    <div
                      className={`text-xl font-bold tabular-nums transition-opacity ${
                        active ? 'opacity-100' : 'opacity-45'
                      }`}
                    >
                      {metrics.goalCalories[option].toLocaleString()}
                    </div>
                    <div className={`mt-0.5 text-[11px] ${mutedClass}`}>
                      kcal/day
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Notifications */}
        {step === 3 && (
          <div className="my-auto py-8 text-center">
            <div
              className={`mx-auto mb-8 flex items-center gap-3 rounded-2xl border p-4 text-left ${
                isDark ? 'border-emerald-500/35 bg-[#050706]' : 'border-emerald-500/35 bg-slate-50'
              }`}
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-bold ${ctaClass}`}
              >
                M
              </span>
              <div className="space-y-1 text-xs">
                <div className="font-semibold">Rest Timer &amp; Check-In Ready</div>
                <div className={mutedClass}>
                  Log your working sets and morning navel waist in 30 seconds.
                </div>
              </div>
            </div>
            <h1 className="text-[26px] font-bold tracking-tight">
              Stay Locked In With Alerts
            </h1>
            <p className={`mt-2 text-sm leading-relaxed ${mutedClass}`}>
              Timer completions, fasted weigh-in reminders, and coach feedback when
              your block updates.
            </p>
          </div>
        )}

        {/* Step 4: Privacy */}
        {step === 4 && (
          <div className="my-auto py-8 text-left">
            <div
              className={`mb-5 flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-bold ${
                isDark
                  ? 'bg-[#22C55E]/15 text-[#34D399]'
                  : 'bg-[#050706] text-[#15803D]'
              }`}
            >
              🔒
            </div>
            <h1 className="text-[26px] font-bold tracking-tight">
              Your Body Data Is Private
            </h1>
            <p className={`mt-3 text-sm leading-relaxed ${mutedClass}`}>
              Height, weight, tape measurements, and check-ins are scoped to your
              Meso &amp; Diet account and shared only with coaches you assign.
            </p>
          </div>
        )}

        {/* Step 5: Summary Hub */}
        {step === 5 && (
          <div className="my-2 space-y-3 pb-14">
            <div className="flex items-center justify-between">
              <h1 className="text-[26px] font-bold tracking-tight">{bottomTab}</h1>
              <Link
                href="/app/diet"
                className="text-xs font-semibold text-[#16A34A] underline dark:text-[#34D399]"
              >
                Full Diet Setup
              </Link>
            </div>

            <div className={`rounded-2xl border p-4 ${cardClass}`}>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#16A34A] dark:text-[#34D399]">
                Live Estimate
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-2xl font-bold tabular-nums">
                  {metrics.tdee} kcal
                </span>
                <span className={`text-xs ${mutedClass}`}>
                  BF {metrics.bf}% · {weightKg} kg
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className={`rounded-2xl border p-3.5 ${cardClass}`}>
                <div className={`text-xs ${mutedClass}`}>Protein Target</div>
                <div className="mt-1 text-xl font-bold tabular-nums">175g</div>
              </div>
              <div className={`rounded-2xl border p-3.5 ${cardClass}`}>
                <div className={`text-xs ${mutedClass}`}>{goal} Target</div>
                <div className="mt-1 text-xl font-bold tabular-nums">
                  {metrics.goalCalories[goal].toLocaleString()} kcal
                </div>
              </div>
            </div>

            <div className={`rounded-2xl border p-3.5 text-sm ${cardClass}`}>
              <div className="font-semibold">Trainer &amp; Coach Tip</div>
              <p className={`mt-1 text-xs leading-relaxed ${mutedClass}`}>
                Keep navel waist and morning weight consistent for 14 days before
                shifting calories off Mifflin-St Jeor.
              </p>
            </div>
          </div>
        )}

        {/* Footer CTA */}
        {step < 5 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(5, s + 1))}
            className={`w-full cursor-pointer rounded-full py-3.5 text-sm font-semibold transition ${ctaClass}`}
          >
            {'Continue'}
          </button>
        ) : (
          <div
            className={`grid grid-cols-4 gap-1 rounded-full border p-1 text-[11px] font-medium ${
              isDark
                ? 'border-emerald-500/35 bg-black/70 backdrop-blur-xl'
                : 'border-emerald-500/35 bg-[#050706] backdrop-blur-xl'
            }`}
          >
            {(['Summary', 'Meso+', 'Workout', 'Coach'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setBottomTab(tab)}
                className={`cursor-pointer rounded-full py-2 transition ${
                  bottomTab === tab ? ctaClass : mutedClass
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
