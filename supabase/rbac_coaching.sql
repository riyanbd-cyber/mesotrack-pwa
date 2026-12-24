-- 1. Profiles table with role-based access (defaults everyone to 'client')
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'client' check (role in ('client', 'coach')),
  coach_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "users read own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "coaches read assigned clients" on public.profiles
  for select using (coach_id = auth.uid());

-- Auto-create profile row on every new signup
create or replace function public.handle_new_user()
returns trigger as $$ begin insert into public.profiles (id, email, full_name, role) values (new.id, new.email, new.raw_user_meta_data->>'full_name', 'client') on conflict (id) do nothing; return new; end; $$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Prescribed plans (Coach = full CRUD, Client = read-only)
create table if not exists public.coach_plans (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  week int not null default 1,
  exercise text not null,
  target_sets int not null default 3,
  target_reps text not null default '8-12',
  target_rir text not null default '1-2',
  coach_note text,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.coach_plans enable row level security;

create policy "coaches manage their clients plans" on public.coach_plans
  for all using (
    coach_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach')
  )
  with check (
    coach_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'coach')
  );

create policy "clients read own prescribed plans" on public.coach_plans
  for select using (client_id = auth.uid());

-- 3. Client logs (Client = fill in actuals, Coach = read-only review)
create table if not exists public.client_logs (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.coach_plans(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  actual_weight text,
  actual_reps text,
  actual_rir text,
  done boolean not null default false,
  client_note text,
  updated_at timestamptz not null default now(),
  unique (plan_id, client_id)
);

alter table public.client_logs enable row level security;

create policy "clients manage own logs" on public.client_logs
  for all using (client_id = auth.uid())
  with check (client_id = auth.uid());

create policy "coaches read assigned client logs" on public.client_logs
  for select using (
    exists (
      select 1 from public.coach_plans cp
      where cp.id = client_logs.plan_id and cp.coach_id = auth.uid()
    )
  );
