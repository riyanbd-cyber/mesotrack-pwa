'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Logo from '@/components/Logo';
import { hasCallNews } from '@/lib/calls';
import { hasCheckInNews } from '@/lib/checkins';
import { countNewFeedback, hasCoachNews } from '@/lib/coach';
import { getFoodNews } from '@/lib/foodRequests';
import '@/lib/install';

const TABS = [
  {
    label: 'Today',
    href: '/app/today',
    match: ['/app/today', '/app/ramadan'],
    icon: <path d="M4 11l8-7 8 7v9h-5.5v-5.5h-5V20H4z" />,
  },
  {
    label: 'Workout',
    href: '/app/workout',
    match: ['/app/workout'],
    icon: <path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12" />,
  },
  {
    label: 'Diet',
    href: '/app/diet',
    match: ['/app/diet'],
    icon: <path d="M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 3v18M17 21V3c-2 1.5-3 4-3 7v3h3" />,
  },
  {
    label: 'Progress',
    href: '/app/progress',
    match: ['/app/progress'],
    icon: <path d="M4 4v16h16M8 15l4-5 3 3 5-7" />,
  },
  {
    label: 'Coach',
    href: '/coaching',
    match: ['/coaching', '/coach'],
    icon: <path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6M18.5 14.5a6.5 6.5 0 0 1 3 5.5" />,
  },
  {
    label: 'Profile',
    href: '/app/profile',
    match: ['/app/profile'],
    icon: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5a7.5 7.5 0 0 1 15 0" />,
  },
];

/** Shared frame for every app page: menu on top (desktop) or at the bottom (phone). */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [news, setNews] = useState<string[]>([]);
  useEffect(() => {
    let current = true;
    const quiet = () => false;
    const look = () => {
      if (document.visibilityState !== 'visible') return;
      const food = getFoodNews().catch(() => ({ coach: false, client: false }));
      void Promise.all([food, countNewFeedback().catch(() => 0), hasCoachNews().catch(quiet), hasCheckInNews().catch(quiet), hasCallNews().catch(quiet)])
        .then(([{ coach, client }, feedback, ...yes]) => current && setNews([...(coach || yes.some(Boolean) ? ['Coach'] : []), ...(client ? ['Diet'] : []), ...(feedback ? ['Profile'] : [])]));
    };
    look();
    // Also when coming back to the app, and every 2 minutes while it's open.
    document.addEventListener('visibilitychange', look);
    const timer = setInterval(look, 120_000);
    return () => {
      current = false;
      document.removeEventListener('visibilitychange', look);
      clearInterval(timer);
    };
  }, [pathname]);
  const isActive = (match: string[]) =>
    match.some((m) => pathname === m || pathname.startsWith(`${m}/`));

  return (
    <div className="pb-20 sm:pb-0">
      <header className="sticky top-0 z-40 hidden border-b border-line bg-ink/90 backdrop-blur-xl sm:block">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/app/today"><Logo /></Link>
          <nav aria-label="Main" className="flex items-center gap-1">
            {TABS.map((tab) => {
              const active = isActive(tab.match);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? 'page' : undefined}
                  className={`relative rounded-full px-3.5 py-1.5 text-sm font-medium ${
                    active ? 'bg-field text-fg' : 'text-muted hover:text-fg'
                  }`}
                >
                  {tab.label}
                  {news.includes(tab.label) && !active && <Dot />}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      {children}

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden"
      >
        {TABS.map((tab) => {
          const active = isActive(tab.match);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? 'text-accent' : 'text-muted'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {tab.icon}
              </svg>
              {tab.label}
              {news.includes(tab.label) && !active && <Dot />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function Dot() {
  return (
    <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent sm:right-1.5 max-sm:right-[calc(50%-1.1rem)] max-sm:top-2.5">
      <span className="sr-only">Something new</span>
    </span>
  );
}
