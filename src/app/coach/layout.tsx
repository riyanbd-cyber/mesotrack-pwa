import type { Metadata } from 'next';
import AppShell from '@/components/AppShell';
import CoachArea from '@/components/coach/CoachArea';

export const metadata: Metadata = { title: 'Coach' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <CoachArea>{children}</CoachArea>
    </AppShell>
  );
}
