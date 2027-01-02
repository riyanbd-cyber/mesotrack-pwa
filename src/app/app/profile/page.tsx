import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import InstallApp from '@/components/InstallApp';
import SignOut from '@/components/SignOut';
import ThemePicker from '@/components/ThemePicker';
import { CONTACT_EMAIL } from '@/lib/contact';
import { createClient } from '@/lib/supabase/server';

const OWNER_LINK = { href: '/app/coaches', title: 'Manage coaches', desc: 'Add coaches and choose who is public' };

const LINKS = [
  { href: '/app/profile/body', title: 'Body stats & goal', desc: 'Weight, measurements and calorie target' },
  { href: '/app/ramadan', title: 'Ramadan mode', desc: 'Sehri, iftar, training and water' },
  { href: '/coach', title: 'For coaches', desc: 'Clients, plans and revenue' },
  { href: '/app/profile/password', title: 'Change password', desc: 'Pick a new one' },
  { href: '/app/feedback', title: 'Send feedback', desc: "Tell us what's wrong or missing" },
];

async function Profile() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth');

  const { data: isOwner } = await supabase.rpc('is_site_admin');
  const { data: unread } = isOwner ? await supabase.rpc('new_feedback') : { data: 0 };
  // Null until approvals are set up in the database.
  const { data: sent } = isOwner ? await supabase.rpc('admin_list_certificates') : { data: null };
  const toCheck = ((sent ?? []) as { status: string }[]).filter((c) => c.status === 'pending').length;
  const ownerLink = toCheck ? { ...OWNER_LINK, desc: `${toCheck} ${toCheck === 1 ? 'coach application' : 'coach applications'} to check` } : OWNER_LINK;

  return (
    <>
      <p className="mt-1 text-sm text-muted">{user.email}</p>
      <div className="mt-6 divide-y divide-line rounded-2xl bg-panel">
        {(isOwner ? [ownerLink, ...LINKS] : LINKS).map((item) => {
          const fresh = item.href === '/app/feedback' && unread > 0;
          return (
          <Link key={item.href} href={item.href} className="flex items-center justify-between gap-4 px-5 py-4">
            <span>
              <span className="block text-sm font-medium text-fg">{item.title}</span>
              <span className={`mt-0.5 block text-xs ${fresh ? 'font-medium text-accent' : 'text-muted'}`}>{fresh ? `${unread} new ${unread === 1 ? 'message' : 'messages'} to read` : item.desc}</span>
            </span>
            <span aria-hidden="true" className="text-muted">›</span>
          </Link>
          );
        })}
      </div>
      <ThemePicker className="mt-6" />
      <InstallApp className="mt-6" />
      <a href="/api/account/export" download className="mt-6 block rounded-2xl bg-panel px-5 py-4 text-sm font-medium">
        Download my data
      </a>
      <SignOut className="w-full cursor-pointer rounded-2xl bg-panel px-5 py-4 text-left text-sm font-medium text-rose-300">Sign out</SignOut>
      <nav aria-label="More" className="mt-8 flex flex-wrap gap-x-6 gap-y-2 px-1 text-sm text-muted">
        <a href={`mailto:${CONTACT_EMAIL}`} className="py-1 hover:text-fg">Contact us</a>
        <Link href="/privacy" className="py-1 hover:text-fg">Privacy</Link>
        <Link href="/terms" className="py-1 hover:text-fg">Terms</Link>
        <Link href="/app/profile/delete" className="py-1 hover:text-rose-300">Delete my account</Link>
      </nav>
    </>
  );
}

export default function ProfilePage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">Profile</h1>
      <Suspense fallback={<p className="mt-1 text-sm text-muted">Loading...</p>}>
        <Profile />
      </Suspense>
    </main>
  );
}
