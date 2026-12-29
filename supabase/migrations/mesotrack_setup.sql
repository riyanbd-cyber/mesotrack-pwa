-- Everything the app needs beyond the original workout tables. Safe to run more than once.

-- 1. DIET
-- Diet goal, meal ticks, swaps and weight log, saved per account.
-- One small row per item, so two devices editing different days don't overwrite each other.
--   profile        body stats and goal
--   weeks          list of week numbers
--   swaps:<week>   food swaps for that week
--   day:<week>:<1-7>  what was eaten that day, plus weight and waist
-- A null value means "deleted", so other devices drop their copy too.
create table if not exists public.diet_data (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null check (key ~ '^(profile|weeks|swaps:[0-9]{1,3}|day:[0-9]{1,3}:[1-7])$'),
  value jsonb check (value is null or octet_length(value::text) < 8192),
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.diet_data enable row level security;

drop policy if exists "diet_data_owner_all" on public.diet_data;
create policy "diet_data_owner_all" on public.diet_data
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.diet_data from anon, authenticated;
grant select, insert, update on public.diet_data to authenticated;

-- 2. DROP SETS
-- Drops (or myo-rep mini-sets) done inside one logged set: [{"load": 60, "reps": 8}, ...]
alter table public.logged_sets add column if not exists sub_sets jsonb;

-- 3. COACHING
-- Someone becomes a coach by filling in their coach page. It is only shown in the public
-- list once you set "listed" to true here in Supabase. Their invite link works either way.
create table if not exists public.coach_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  headline text not null default '' check (char_length(headline) <= 120),
  bio text not null default '' check (char_length(bio) <= 1000),
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  currency text not null default 'BDT' check (currency in ('BDT','USD','EUR','GBP','INR','AUD','CAD')),
  accepting boolean not null default true,
  listed boolean not null default false,
  created_at timestamptz not null default now()
);

-- One row per client. Clients ask to join; the coach accepts. Changes go through the functions below.
create table if not exists public.coach_clients (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coach_profiles(user_id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  client_name text not null check (char_length(btrim(client_name)) between 1 and 80),
  contact text not null default '' check (char_length(contact) <= 120),
  goal text not null default '' check (char_length(goal) <= 300),
  status text not null default 'requested' check (status in ('requested','active','declined','ended')),
  monthly_fee numeric(12,2) not null default 0 check (monthly_fee >= 0),
  message text not null default '' check (char_length(message) <= 2000),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  check (coach_id <> client_id)
);
create unique index if not exists coach_clients_one_coach
  on public.coach_clients (client_id) where status in ('requested','active');
create index if not exists coach_clients_coach on public.coach_clients (coach_id);

-- Private notes. Clients can never read these.
create table if not exists public.coach_notes (
  link_id uuid primary key references public.coach_clients(id) on delete cascade,
  coach_id uuid not null default auth.uid() references public.coach_profiles(user_id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000)
);

-- Payments the coach has recorded. Kept even if the client later deletes their account.
create table if not exists public.coach_payments (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references public.coach_profiles(user_id) on delete cascade,
  link_id uuid references public.coach_clients(id) on delete set null,
  client_name text not null check (char_length(client_name) <= 80),
  amount numeric(12,2) not null check (amount > 0),
  paid_on date not null default current_date,
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists coach_payments_coach on public.coach_payments (coach_id, paid_on desc);

alter table public.coach_profiles enable row level security;
alter table public.coach_clients enable row level security;
alter table public.coach_notes enable row level security;
alter table public.coach_payments enable row level security;

revoke all on public.coach_profiles, public.coach_clients, public.coach_notes, public.coach_payments
  from anon, authenticated;
grant select on public.coach_profiles to anon, authenticated;
grant insert (name, headline, bio, monthly_fee, currency, accepting) on public.coach_profiles to authenticated;
grant update (name, headline, bio, monthly_fee, accepting) on public.coach_profiles to authenticated;
grant select on public.coach_clients to authenticated;
grant select, insert, update on public.coach_notes to authenticated;
grant select, delete on public.coach_payments to authenticated;
grant insert (link_id, client_name, amount, paid_on, note) on public.coach_payments to authenticated;

drop policy if exists "coach_profiles_read" on public.coach_profiles;
create policy "coach_profiles_read" on public.coach_profiles
  for select using (listed or user_id = (select auth.uid()));
drop policy if exists "coach_profiles_insert" on public.coach_profiles;
create policy "coach_profiles_insert" on public.coach_profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "coach_profiles_update" on public.coach_profiles;
create policy "coach_profiles_update" on public.coach_profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "coach_clients_read" on public.coach_clients;
create policy "coach_clients_read" on public.coach_clients
  for select to authenticated
  using (coach_id = (select auth.uid()) or client_id = (select auth.uid()));

drop policy if exists "coach_notes_own" on public.coach_notes;
create policy "coach_notes_own" on public.coach_notes
  for all to authenticated
  using (coach_id = (select auth.uid()))
  with check (coach_id = (select auth.uid()) and exists (
    select 1 from public.coach_clients c where c.id = link_id and c.coach_id = (select auth.uid())));

drop policy if exists "coach_payments_own" on public.coach_payments;
create policy "coach_payments_own" on public.coach_payments
  for all to authenticated
  using (coach_id = (select auth.uid()))
  with check (coach_id = (select auth.uid()) and exists (
    select 1 from public.coach_clients c where c.id = link_id and c.coach_id = (select auth.uid())));

-- True only while the signed-in person is this client's current coach.
create or replace function public.is_my_client(p_client uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.coach_clients c
    where c.client_id = p_client and c.coach_id = auth.uid() and c.status = 'active');
$$;

-- The public part of a coach page, for invite links and for clients of an unlisted coach.
create or replace function public.get_coach(p_coach uuid)
returns table (user_id uuid, name text, headline text, bio text, monthly_fee numeric, currency text, accepting boolean)
language sql stable security definer set search_path = '' as $$
  select c.user_id, c.name, c.headline, c.bio, c.monthly_fee, c.currency, c.accepting
  from public.coach_profiles c where c.user_id = p_coach;
$$;

create or replace function public.request_coach(p_coach uuid, p_name text, p_contact text, p_goal text)
returns void language plpgsql security definer set search_path = '' as $$
declare fee numeric;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select c.monthly_fee into fee from public.coach_profiles c where c.user_id = p_coach and c.accepting;
  if not found then raise exception 'This coach is not taking new clients'; end if;
  insert into public.coach_clients (coach_id, client_id, client_name, contact, goal, monthly_fee)
  values (p_coach, auth.uid(), btrim(p_name), btrim(p_contact), btrim(p_goal), fee);
end $$;

create or replace function public.answer_request(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.coach_clients
    set status = case when p_accept then 'active' else 'declined' end,
        started_at = case when p_accept then now() end
    where id = p_id and coach_id = auth.uid() and status = 'requested';
  if not found then raise exception 'Request not found'; end if;
end $$;

-- Either side can end it at any time. The coach loses access straight away.
create or replace function public.end_coaching(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.coach_clients set status = 'ended', ended_at = now()
    where id = p_id and auth.uid() in (coach_id, client_id) and status in ('requested','active');
  if not found then raise exception 'Not found'; end if;
end $$;

create or replace function public.update_client(p_id uuid, p_fee numeric, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.coach_clients set monthly_fee = p_fee, message = p_message
    where id = p_id and coach_id = auth.uid() and status = 'active';
  if not found then raise exception 'Client not found'; end if;
end $$;

revoke execute on function public.is_my_client(uuid), public.get_coach(uuid),
  public.request_coach(uuid, text, text, text), public.answer_request(uuid, boolean),
  public.end_coaching(uuid), public.update_client(uuid, numeric, text) from public, anon, authenticated;
grant execute on function public.get_coach(uuid) to anon, authenticated;
grant execute on function public.is_my_client(uuid), public.request_coach(uuid, text, text, text),
  public.answer_request(uuid, boolean), public.end_coaching(uuid),
  public.update_client(uuid, numeric, text) to authenticated;

-- What a current coach may do with a client's data: read diet and workouts, change the
-- calorie goal, and change the workout plan. Logged workouts and meals stay read-only.
drop policy if exists "diet_data_coach_read" on public.diet_data;
create policy "diet_data_coach_read" on public.diet_data
  for select to authenticated using (public.is_my_client(user_id));
drop policy if exists "diet_data_coach_insert" on public.diet_data;
create policy "diet_data_coach_insert" on public.diet_data
  for insert to authenticated with check (key = 'profile' and public.is_my_client(user_id));
drop policy if exists "diet_data_coach_update" on public.diet_data;
create policy "diet_data_coach_update" on public.diet_data
  for update to authenticated
  using (key = 'profile' and public.is_my_client(user_id))
  with check (key = 'profile' and public.is_my_client(user_id));

-- When each workout was finished.
alter table public.workout_sessions add column if not exists created_at timestamptz;
alter table public.workout_sessions alter column created_at set default now();

drop policy if exists "coach_read_schedules" on public.workout_schedules;
create policy "coach_read_schedules" on public.workout_schedules
  for select to authenticated using (public.is_my_client(user_id));
drop policy if exists "coach_add_schedules" on public.workout_schedules;
create policy "coach_add_schedules" on public.workout_schedules
  for insert to authenticated with check (public.is_my_client(user_id));

drop policy if exists "coach_edit_days" on public.schedule_days;
create policy "coach_edit_days" on public.schedule_days
  for all to authenticated
  using (exists (select 1 from public.workout_schedules s
    where s.id = schedule_days.schedule_id and public.is_my_client(s.user_id)))
  with check (exists (select 1 from public.workout_schedules s
    where s.id = schedule_days.schedule_id and public.is_my_client(s.user_id)));

drop policy if exists "coach_edit_slots" on public.routine_slots;
create policy "coach_edit_slots" on public.routine_slots
  for all to authenticated
  using (exists (select 1 from public.schedule_days d
    join public.workout_schedules s on s.id = d.schedule_id
    where d.id = routine_slots.schedule_day_id and public.is_my_client(s.user_id)))
  with check (exists (select 1 from public.schedule_days d
    join public.workout_schedules s on s.id = d.schedule_id
    where d.id = routine_slots.schedule_day_id and public.is_my_client(s.user_id)));

drop policy if exists "coach_edit_sets" on public.prescribed_sets;
create policy "coach_edit_sets" on public.prescribed_sets
  for all to authenticated
  using (exists (select 1 from public.routine_slots r
    join public.schedule_days d on d.id = r.schedule_day_id
    join public.workout_schedules s on s.id = d.schedule_id
    where r.id = prescribed_sets.routine_slot_id and public.is_my_client(s.user_id)))
  with check (exists (select 1 from public.routine_slots r
    join public.schedule_days d on d.id = r.schedule_day_id
    join public.workout_schedules s on s.id = d.schedule_id
    where r.id = prescribed_sets.routine_slot_id and public.is_my_client(s.user_id)));

drop policy if exists "coach_read_exercises" on public.exercises;
create policy "coach_read_exercises" on public.exercises
  for select to authenticated using (public.is_my_client(user_id));
drop policy if exists "coach_add_exercises" on public.exercises;
create policy "coach_add_exercises" on public.exercises
  for insert to authenticated with check (public.is_my_client(user_id));

drop policy if exists "coach_read_sessions" on public.workout_sessions;
create policy "coach_read_sessions" on public.workout_sessions
  for select to authenticated using (public.is_my_client(user_id));
drop policy if exists "coach_read_logged_sets" on public.logged_sets;
create policy "coach_read_logged_sets" on public.logged_sets
  for select to authenticated using (exists (select 1 from public.workout_sessions w
    where w.id = logged_sets.session_id and public.is_my_client(w.user_id)));

-- Make the API notice the changes straight away.
notify pgrst, 'reload schema';

-- 4. SAFETY CHECK
-- Should show NO rows. Any table listed here is readable by every signed-in user.
select c.relname as "tables without privacy rules switched on"
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
order by 1;
