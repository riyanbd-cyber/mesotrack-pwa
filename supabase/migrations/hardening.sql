create index if not exists idx_weight_logs_user_id on public.weight_logs (user_id);
create index if not exists idx_workout_logs_user_id on public.workout_logs (user_id);

alter table public.workout_logs
  add column if not exists client_event_id text unique;

alter table public.weight_logs enable row level security;
alter table public.workout_logs enable row level security;

drop policy if exists "weight_logs_owner_all" on public.weight_logs;
create policy "weight_logs_owner_all" on public.weight_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "workout_logs_owner_all" on public.workout_logs;
create policy "workout_logs_owner_all" on public.workout_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
