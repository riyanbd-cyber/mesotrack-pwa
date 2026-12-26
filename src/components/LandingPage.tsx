'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const NAV_MENUS: {
  label: string;
  items: { title: string; desc: string; href: string }[];
}[] = [
  {
    label: 'Workouts',
    items: [
      { title: 'Mesocycle Tracker', desc: 'Weekly blocks, splits & progressive overload', href: '/app/workout' },
      { title: 'Working Sets & RIR', desc: 'Log load, reps, drop sets & myo-reps', href: '/app/workout' },
      { title: 'Custom Rest Timer', desc: 'Exact 1s–59:59 intervals built for the gym', href: '/app/workout' },
    ],
  },
  {
    label: 'Nutrition',
    items: [
      { title: '4-Step Diet Setup', desc: 'Mifflin-St Jeor BMR & U.S. Navy tape BF%', href: '/app/diet' },
      { title: 'Macro Targets', desc: 'Protein, carbs & fats tuned to your goal', href: '/app/diet' },
      { title: 'Daily Meal Structure', desc: 'Consistent, weighed nutrition tracking', href: '/app/diet' },
    ],
  },
  {
    label: 'Mesocycles',
    items: [
      { title: 'Push / Pull / Legs', desc: 'Structured multi-week progression', href: '/app/workout?week=1' },
      { title: 'Weekly Volume', desc: 'Track sets & progression week to week', href: '/app/workout' },
    ],
  },
  {
    label: 'Coaches',
    items: [
      { title: 'Coach Workspace', desc: 'Manage athletes, cardio & check-ins', href: '/coach/workspace' },
      { title: 'Client Coaching', desc: 'Request structured coaching support', href: '/coaching' },
    ],
  },
  {
    label: 'Check-Ins',
    items: [
      { title: 'Fasted Check-In', desc: 'Morning weight, navel waist & photos', href: '/coach/workspace' },
      { title: 'Cardio Logging', desc: 'Treadmill, incline walk & machine sessions', href: '/coach/workspace' },
    ],
  },
  {
    label: 'Pricing',
    items: [
      { title: 'Free Athlete Account', desc: 'Full workout & macro setup included', href: '/auth?mode=signup' },
      { title: 'Sign In', desc: 'Open your existing training block', href: '/auth?mode=login' },
    ],
  },
  {
    label: 'Support',
    items: [
      { title: 'Get Started', desc: 'Create your Meso & Diet account', href: '/auth?mode=signup' },
      { title: 'Open Diet Portal', desc: 'Jump straight to your macro setup', href: '/app/diet' },
    ],
  },
];

const STATEMENTS = [
  {
    bold: 'All-new Mesocycle Tracker',
    rest: ' helps you weight train with personalized blocks that adapt as you get stronger.',
  },
  {
    bold: '4-step precision nutrition,',
    rest: ' from Mifflin-St Jeor BMR to U.S. Navy tape body fat estimates. Tuned for cuts, maintenance, and lean builds.',
  },
  {
    bold: 'Real-time gym metrics',
    rest: ' with working sets, drop sets, myo-reps, custom rest timers, and coach-ready fasted check-ins.',
  },
];

const ROUTINE_CARDS = [
  {
    eyebrow: 'New Athletes',
    title: 'Free workout log',
    desc: 'Build your mesocycle, log working sets, and run exact custom rest timers from your phone.',
    primary: { label: 'Start free', href: '/auth?mode=signup' },
    secondary: null,
  },
  {
    eyebrow: 'Nutrition Setup',
    title: '4-step macro plan',
    desc: 'Calculate your body fat %, lean mass, BMR, and daily maintenance calories in under two minutes.',
    primary: { label: 'Try it free', href: '/app/diet' },
    secondary: null,
  },
  {
    eyebrow: 'Meso Coach',
    title: 'Coach workspace',
    desc: 'Review fasted check-ins, track client cardio, and keep every training block in one place.',
    primary: { label: 'Open Coach', href: '/coach/workspace' },
    secondary: { label: 'Learn more', href: '/coaching' },
  },
];

export default function LandingPage() {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isShowcasePlaying, setIsShowcasePlaying] = useState(true);
  const [visibleStatements, setVisibleStatements] = useState<boolean[]>(
    STATEMENTS.map(() => false)
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const statementRefs = useRef<(HTMLParagraphElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.idx);
            setVisibleStatements((prev) => {
              if (prev[idx]) return prev;
              const next = [...prev];
              next[idx] = true;
              return next;
            });
          }
        });
      },
      { threshold: 0.25 }
    );

    statementRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const toggleHeroVideo = () => {
    const vid = videoRef.current;
    if (!vid) {
      setIsPlaying((p) => !p);
      return;
    }
    if (vid.paused) {
      vid.play().catch(() => {});
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const activeNav = NAV_MENUS.find((m) => m.label === openMenu);

  return (
    <div
      className="min-h-screen bg-white text-[#1D1D1F] antialiased selection:bg-[#B6F500] selection:text-black"
      onMouseLeave={() => setOpenMenu(null)}
    >
      <header className="relative z-50 bg-white">
        <div className="mx-auto flex h-11 max-w-[1024px] items-center justify-between px-4 text-[12px] font-normal text-[#1D1D1F]/80">
          <Link href="/" className="font-semibold tracking-tight text-[#1D1D1F]">
            Meso<span className="text-[#5A7A00]">&amp;</span>Diet
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {NAV_MENUS.map((menu) => (
              <button
                key={menu.label}
                type="button"
                onMouseEnter={() => setOpenMenu(menu.label)}
                onClick={() =>
                  setOpenMenu((prev) => (prev === menu.label ? null : menu.label))
                }
                className={`cursor-pointer transition-colors hover:text-black ${
                  openMenu === menu.label ? 'font-medium text-black' : ''
                }`}
              >
                {menu.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href="/auth?mode=login"
              className="text-[12px] text-[#1D1D1F]/80 hover:text-black"
            >
              Sign In
            </Link>
          </div>
        </div>

        {activeNav && (
          <div className="absolute inset-x-0 top-11 z-50 border-t border-black/5 bg-white/95 backdrop-blur-2xl shadow-[0_24px_48px_rgba(0,0,0,0.08)] transition-all duration-200">
            <div className="mx-auto grid max-w-[1024px] grid-cols-1 gap-4 px-6 py-8 sm:grid-cols-3">
              {activeNav.items.map((item) => (
                <Link
                  key={item.title}
                  href={item.href}
                  onClick={() => setOpenMenu(null)}
                  className="group rounded-2xl p-4 transition-colors hover:bg-[#F5F5F7]"
                >
                  <div className="text-[15px] font-semibold text-[#1D1D1F] group-hover:text-black">
                    {item.title}
                  </div>
                  <div className="mt-1 text-[13px] text-[#6E6E73]">
                    {item.desc}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      <div className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-13 max-w-[1024px] items-center justify-between px-4">
          <div className="text-[19px] font-semibold tracking-tight text-[#1D1D1F]">
            Meso &amp; Diet+
          </div>
          <Link
            href="/auth?mode=signup"
            className="rounded-full bg-[#B6F500] px-4 py-1.5 text-[12px] font-semibold text-black transition-transform hover:brightness-95 active:scale-95"
          >
            Try it free*
          </Link>
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 bg-white py-3 text-[13px] text-[#1D1D1F]">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-black text-[11px] font-bold text-[#B6F500]">
          M
        </span>
        <span>
          Open it directly in the{' '}
          <Link href="/app/diet" className="font-medium underline underline-offset-2">
            Meso &amp; Diet app
          </Link>
          .
        </span>
      </div>

      <section className="relative h-[78vh] min-h-[520px] w-full overflow-hidden bg-[#0E1113]">
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          className={`h-full w-full object-cover transition-[filter,transform] duration-500 ${
            openMenu ? 'scale-[1.03] blur-xl brightness-75' : 'scale-100 blur-0'
          }`}
          poster="https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1800&q=85"
        >
          <source src="/hero-workout.mp4" type="video/mp4" />
        </video>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

        {openMenu && (
          <div
            onClick={() => setOpenMenu(null)}
            className="absolute inset-0 z-10 bg-black/20 backdrop-blur-md transition-opacity"
          />
        )}

        <button
          type="button"
          onClick={toggleHeroVideo}
          aria-label={isPlaying ? 'Pause hero video' : 'Play hero video'}
          className="absolute right-6 top-6 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/90 text-[12px] font-bold text-black shadow-md backdrop-blur-md transition hover:scale-105"
        >
          {isPlaying ? '❚❚' : '▶'}
        </button>

        <div className="absolute inset-x-0 bottom-0 z-20 mx-auto max-w-[1024px] px-6 pb-14 md:pb-20">
          <div className="mb-2 flex items-center gap-1.5 text-[20px] font-semibold text-white">
            <span>Meso &amp; Diet+</span>
          </div>
          <h1 className="max-w-xl text-[44px] font-bold leading-[1.05] tracking-[-0.03em] text-white sm:text-[60px]">
            Gets you training.
            <br />
            Keeps you progressing.
          </h1>
          <div className="mt-7 flex items-center gap-3">
            <Link
              href="/auth?mode=signup"
              className="rounded-full bg-[#B6F500] px-6 py-3 text-[15px] font-semibold text-black transition hover:brightness-95 active:scale-95"
            >
              Try it free*
            </Link>
            <Link
              href="/auth?mode=login"
              className="rounded-full border border-white/35 bg-white/10 px-6 py-3 text-[15px] font-medium text-white backdrop-blur-md transition hover:bg-white/20"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[780px] space-y-10 px-6 py-28 text-center md:py-36">
        {STATEMENTS.map((s, idx) => (
          <p
            key={s.bold}
            data-idx={idx}
            ref={(el) => {
              statementRefs.current[idx] = el;
            }}
            style={{ transitionDelay: `${idx * 90}ms` }}
            className={`text-[22px] font-semibold leading-[1.35] tracking-[-0.02em] transition-all duration-700 ease-out sm:text-[26px] ${
              visibleStatements[idx]
                ? 'translate-y-0 opacity-100 blur-0'
                : 'translate-y-8 opacity-0 blur-[8px]'
            }`}
          >
            <span className="text-[#1D1D1F]">{s.bold}</span>
            <span className="text-[#86868B]">{s.rest}</span>
          </p>
        ))}
      </section>

      <section className="mx-auto max-w-[1120px] px-6 pb-24">
        <h2 className="mb-8 text-[36px] font-bold tracking-[-0.03em] text-[#1D1D1F] sm:text-[48px]">
          Start a new routine for free.
        </h2>

        <div className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 md:grid md:grid-cols-3 md:overflow-visible">
          {ROUTINE_CARDS.map((card) => (
            <div
              key={card.title}
              className="flex min-w-[290px] snap-start flex-col justify-between rounded-[28px] bg-[#F5F5F7] p-8 md:min-w-0"
            >
              <div>
                <div className="text-[13px] font-semibold text-[#1D1D1F]">
                  {card.eyebrow}
                </div>
                <div className="mt-2 text-[26px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
                  {card.title}
                </div>
                <p className="mt-2 text-[17px] leading-[1.4] text-[#6E6E73]">
                  {card.desc}
                </p>
              </div>
              <div className="mt-8 flex items-center gap-3">
                <Link
                  href={card.primary.href}
                  className="rounded-full bg-[#B6F500] px-5 py-2 text-[13px] font-semibold text-black transition hover:brightness-95"
                >
                  {card.primary.label}
                </Link>
                {card.secondary && (
                  <Link
                    href={card.secondary.href}
                    className="rounded-full border border-[#1D1D1F]/25 px-5 py-2 text-[13px] font-medium text-[#1D1D1F] transition hover:bg-black/5"
                  >
                    {card.secondary.label}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1120px] px-6 pb-24">
        <div className="relative overflow-hidden rounded-[32px] bg-[#F5F5F7] p-8 sm:p-12">
          <p className="max-w-[520px] text-[17px] leading-[1.45] text-[#6E6E73]">
            <span className="font-semibold text-[#1D1D1F]">
              Make progress with each workout.
            </span>{' '}
            Get a structured weekly training plan based on your split and
            equipment. Log working sets, drop sets, myo-reps, and exact rest
            intervals—and keep your coach synced from your phone.
          </p>

          <div className="relative mt-10 flex items-center gap-4 overflow-x-auto pb-4 snap-x snap-mandatory">
            {[
              'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=600&q=80',
              'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=600&q=80',
              'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=600&q=80',
            ].map((src, i) => (
              <div
                key={src}
                className="h-[220px] min-w-[200px] snap-start overflow-hidden rounded-2xl bg-black/5 sm:h-[260px] sm:min-w-[240px]"
              >
                <img
                  src={src}
                  alt={`Meso & Diet training session ${i + 1}`}
                  className={`h-full w-full object-cover transition-transform duration-700 ${
                    isShowcasePlaying ? 'scale-100' : 'scale-105 grayscale-[15%]'
                  }`}
                />
              </div>
            ))}

            <div className="relative ml-2 h-[340px] min-w-[210px] snap-start rounded-[34px] border-[7px] border-[#1D1D1F] bg-[#0B0F10] p-3 text-white shadow-[0_24px_50px_rgba(0,0,0,0.22)]">
              <div className="mx-auto mb-3 h-4 w-16 rounded-full bg-black" />
              <div className="flex items-center justify-between text-[10px] text-white/70">
                <span>175g PRO</span>
                <span className="rounded-full bg-[#B6F500] px-1.5 py-0.5 font-bold text-black">
                  WK 1
                </span>
              </div>
              <div className="mt-3 rounded-xl bg-white/10 p-3">
                <div className="text-[11px] font-semibold text-[#B6F500]">
                  Push · Working Set
                </div>
                <div className="mt-1 text-[15px] font-bold">Incline Press</div>
                <div className="mt-3 flex justify-between text-[12px]">
                  <div>
                    <div className="text-[9px] text-white/50">LOAD</div>
                    <div className="font-bold">80 kg</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-white/50">REPS</div>
                    <div className="font-bold">8</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-white/50">RIR</div>
                    <div className="font-bold">1</div>
                  </div>
                </div>
              </div>
              <div className="mt-3 rounded-xl bg-[#B6F500]/15 p-3 text-center">
                <div className="text-[9px] uppercase tracking-wider text-[#B6F500]">
                  Rest Timer
                </div>
                <div className="mt-0.5 text-[22px] font-bold tabular-nums text-white">
                  02:30
                </div>
              </div>
              <Link
                href="/app/workout"
                className="mt-3 block rounded-full bg-[#B6F500] py-1.5 text-center text-[11px] font-bold text-black"
              >
                Open Workout
              </Link>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsShowcasePlaying((p) => !p)}
            aria-label={isShowcasePlaying ? 'Pause showcase' : 'Play showcase'}
            className="absolute bottom-6 right-6 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-[10px] font-bold text-black shadow-sm"
          >
            {isShowcasePlaying ? '❚❚' : '▶'}
          </button>
        </div>

        <h2 className="mt-24 text-center text-[40px] font-bold leading-[1.06] tracking-[-0.03em] text-[#1D1D1F] sm:text-[56px]">
          Routines that work for you.
          <br />
          And with you.
        </h2>
        <div className="mt-8 flex justify-center">
          <Link
            href="/auth?mode=signup"
            className="rounded-full bg-[#B6F500] px-7 py-3 text-[15px] font-semibold text-black transition hover:brightness-95"
          >
            Get started free
          </Link>
        </div>
      </section>

      <footer className="border-t border-black/[0.06] bg-[#F5F5F7] py-8 text-center text-[12px] text-[#6E6E73]">
        Meso &amp; Diet — Mesocycle Programming Meets Macro Tracking · Methodology built by Ryan Haque
      </footer>
    </div>
  );
}
