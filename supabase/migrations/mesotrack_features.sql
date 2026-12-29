-- Site owner tools, coach chat, and account deletion. Run after mesotrack_setup.sql. Safe to run more than once.

-- 1. PARTIAL REPS
-- The app sends this with every logged set, so finishing a workout fails without it.
alter table public.logged_sets add column if not exists partials integer not null default 0;

-- 2. SITE OWNER
-- People here can add coaches and choose who is in the public list. Only editable in Supabase.
create table if not exists public.site_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.site_admins enable row level security;
revoke all on public.site_admins from anon, authenticated;

create or replace function public.is_site_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.site_admins a where a.user_id = auth.uid());
$$;

create or replace function public.admin_list_coaches()
returns table (user_id uuid, email text, name text, headline text, bio text, monthly_fee numeric,
  currency text, accepting boolean, listed boolean, clients bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_site_admin() then raise exception 'Only the site owner can do this'; end if;
  return query
    select c.user_id, u.email::text, c.name, c.headline, c.bio, c.monthly_fee, c.currency, c.accepting, c.listed,
      (select count(*) from public.coach_clients k where k.coach_id = c.user_id and k.status = 'active')
    from public.coach_profiles c join auth.users u on u.id = c.user_id
    order by c.created_at;
end $$;

-- Adds a coach page for someone who already has an account, or changes it. The currency stays as first chosen.
create or replace function public.admin_save_coach(p_email text, p_name text, p_headline text, p_bio text,
  p_fee numeric, p_currency text, p_accepting boolean, p_listed boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if not public.is_site_admin() then raise exception 'Only the site owner can do this'; end if;
  select u.id into target from auth.users u where lower(u.email) = lower(btrim(p_email)) limit 1;
  if target is null then
    raise exception 'No account uses that email yet. Ask them to sign up first, then add them here.';
  end if;
  insert into public.coach_profiles (user_id, name, headline, bio, monthly_fee, currency, accepting, listed)
  values (target, btrim(p_name), btrim(p_headline), btrim(p_bio), p_fee, p_currency, p_accepting, p_listed)
  on conflict (user_id) do update set name = excluded.name, headline = excluded.headline, bio = excluded.bio,
    monthly_fee = excluded.monthly_fee, accepting = excluded.accepting, listed = excluded.listed;
end $$;

-- 3. CHAT between a coach and their client
create table if not exists public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.coach_clients(id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists coach_messages_link on public.coach_messages (link_id, created_at desc);
alter table public.coach_messages enable row level security;
revoke all on public.coach_messages from anon, authenticated;
grant select on public.coach_messages to authenticated;
grant insert (link_id, body) on public.coach_messages to authenticated;

-- A coach loses the conversation when coaching ends, like everything else. The client keeps it.
drop policy if exists "coach_messages_read" on public.coach_messages;
create policy "coach_messages_read" on public.coach_messages
  for select to authenticated using (exists (select 1 from public.coach_clients c where c.id = link_id
    and (c.client_id = (select auth.uid()) or (c.coach_id = (select auth.uid()) and c.status = 'active'))));
drop policy if exists "coach_messages_send" on public.coach_messages;
create policy "coach_messages_send" on public.coach_messages
  for insert to authenticated with check (sender_id = (select auth.uid()) and exists (
    select 1 from public.coach_clients c where c.id = link_id and c.status = 'active'
      and (select auth.uid()) in (c.client_id, c.coach_id)));

create or replace function public.read_messages(p_link uuid)
returns void language sql security definer set search_path = '' as $$
  update public.coach_messages m set read_at = now()
  where m.link_id = p_link and m.read_at is null and m.sender_id <> auth.uid()
    and exists (select 1 from public.coach_clients c where c.id = p_link and c.status = 'active'
      and auth.uid() in (c.client_id, c.coach_id));
$$;

-- 4. DELETE MY ACCOUNT
-- Workouts and plans go first because they point at the person's own exercises.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  delete from public.workout_sessions where user_id = auth.uid();
  delete from public.workout_schedules where user_id = auth.uid();
  delete from public.exercises where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.is_site_admin(), public.admin_list_coaches(),
  public.admin_save_coach(text, text, text, text, numeric, text, boolean, boolean),
  public.read_messages(uuid), public.delete_my_account() from public, anon, authenticated;
grant execute on function public.is_site_admin(), public.admin_list_coaches(),
  public.admin_save_coach(text, text, text, text, numeric, text, boolean, boolean),
  public.read_messages(uuid), public.delete_my_account() to authenticated;

notify pgrst, 'reload schema';
