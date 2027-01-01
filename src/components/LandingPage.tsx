import Link from 'next/link';
import Logo from '@/components/Logo';
import { CONTACT_EMAIL } from '@/lib/contact';
import { PRIMARY, SECONDARY } from '@/components/ui';

const FEATURES = [
  { title: 'Workouts', text: 'Log weight, reps and RIR in a tap or two. Pick a ready-made program or build your own.' },
  { title: 'Diet', text: 'Get a calorie target and daily meals, then add anything else you eat.' },
  { title: 'Progress', text: 'See your weight, best lifts and every workout you have finished.' },
  { title: 'Coaching', text: 'Work with a coach who sees your progress, adjusts your plan and answers your questions.' },
];
const SETS = [
  { n: '1', kg: '80', reps: '10' },
  { n: '2', kg: '80', reps: '9' },
];

export default function LandingPage() {
  return (
    <div className="isolate overflow-x-clip">
    <div className="mx-auto max-w-5xl px-5">
      <header className="flex h-16 items-center justify-between">
        <Logo />
        <Link href="/auth?mode=login" className="py-2 text-sm font-medium text-muted hover:text-fg">Sign in</Link>
      </header>

      <main>
        <section className="grid items-center gap-14 py-12 sm:py-20 md:grid-cols-[1.1fr_1fr]">
          <div>
            <h1 className="text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              Train. Eat.
              <br />
              See it <span className="text-accent">add up.</span>
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">
              Your workouts and your diet in one simple place, week after week.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/auth?mode=signup" className={`${PRIMARY} px-7 py-3.5`}>Start free</Link>
              <Link href="/app/diet" className={`${SECONDARY} px-7 py-3.5`}>Try the diet planner</Link>
            </div>
          </div>
          <Preview />
        </section>

        <section aria-label="What you get" className="grid gap-8 border-t border-line py-14 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title}>
              <h2 className="text-lg font-semibold">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.text}</p>
            </div>
          ))}
        </section>

        <section className="mb-16 flex flex-col items-start justify-between gap-6 rounded-3xl bg-panel p-8 sm:flex-row sm:items-center sm:p-10">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Are you a coach?</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
              Manage your clients, edit their workouts and diet, and keep track of who has paid.
            </p>
          </div>
          <Link href="/coach" className={`${SECONDARY} shrink-0`}>Set up your coach page</Link>
        </section>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-8 text-xs text-muted">
        <span>Meso &amp; Diet · Built by Ryan Haque</span>
        <nav aria-label="More" className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/coaching" className="py-1 hover:text-fg">Find a coach</Link>
          <a href={`mailto:${CONTACT_EMAIL}`} className="py-1 hover:text-fg">Contact us</a>
          <Link href="/privacy" className="py-1 hover:text-fg">Privacy</Link>
          <Link href="/terms" className="py-1 hover:text-fg">Terms</Link>
        </nav>
      </footer>
    </div>
    </div>
  );
}

/** A picture of the app, made from the same pieces. Not interactive. */
function Preview() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-sm select-none">
      <div className="absolute -inset-10 -z-10 rounded-full bg-accent/15 blur-3xl" />
      <div className="rounded-3xl border border-line bg-panel p-5 shadow-2xl">
        <div className="flex items-baseline justify-between">
          <span className="text-lg font-semibold">Bench Press</span>
          <span className="text-xs text-muted">3 of 4 sets</span>
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-field"><div className="h-full w-3/4 rounded-full bg-accent" /></div>
        <div className="mt-5 flex flex-col gap-2.5 text-center font-semibold">
          {SETS.map((s) => (
            <div key={s.n} className="grid grid-cols-[1.75rem_1fr_1fr_2.75rem] items-center gap-2">
              <span className="text-sm text-muted">{s.n}</span>
              <span className="rounded-lg bg-field py-2.5">{s.kg} <span className="text-xs font-normal text-muted">kg</span></span>
              <span className="rounded-lg bg-field py-2.5">{s.reps} <span className="text-xs font-normal text-muted">reps</span></span>
              <span className="rounded-xl bg-accent py-2.5 text-ink">✓</span>
            </div>
          ))}
          <div className="ml-4 border-l-2 border-accent/40 pl-3">
            <div className="grid grid-cols-[3.5rem_1fr_1fr] items-center gap-2 text-sm">
              <span className="text-left text-xs font-medium text-muted">Drop 1</span>
              <span className="rounded-lg bg-field py-2">64 kg</span>
              <span className="rounded-lg bg-field py-2">8 reps</span>
            </div>
          </div>
        </div>
      </div>
      <div className="relative -mt-4 ml-auto w-4/5 rounded-3xl border border-line bg-panel p-5 shadow-2xl">
        <p className="text-3xl font-bold">1,480 <span className="text-sm font-normal text-muted">of 2,260 kcal</span></p>
        <div className="mt-4 grid grid-cols-3 gap-3 text-xs text-muted">
          {[['Protein', 'w-3/4'], ['Carbs', 'w-3/5'], ['Fat', 'w-1/2']].map(([label, width]) => (
            <div key={label}>
              {label}
              <div className="mt-1.5 h-1.5 rounded-full bg-field"><div className={`h-full rounded-full bg-accent ${width}`} /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
