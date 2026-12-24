create table if not exists public.coaching_requests (id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id) on delete cascade,coach_id text not null,coach_name text not null,client_name text not null,contact text not null,goal text not null,days_per_week int not null default 5,status text not null default 'active',created_at timestamptz not null default now());
alter table public.coaching_requests enable row level security;
create policy "own coaching requests" on public.coaching_requests for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
