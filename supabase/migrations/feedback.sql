-- Messages people send from "Send feedback". Safe to run more than once.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  email text not null default coalesce(auth.jwt() ->> 'email', ''),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists feedback_newest on public.feedback (created_at desc);
create index if not exists feedback_user on public.feedback (user_id);

alter table public.feedback enable row level security;

-- People can only fill in the message. Who and when are set by the database.
revoke all on public.feedback from anon, authenticated;
grant select, insert (body) on public.feedback to authenticated;

drop policy if exists "Send feedback" on public.feedback;
create policy "Send feedback" on public.feedback for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Read own feedback, owner reads all" on public.feedback;
create policy "Read own feedback, owner reads all" on public.feedback for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_site_admin()));

notify pgrst, 'reload schema';
