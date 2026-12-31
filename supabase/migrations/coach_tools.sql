-- Starting questions, notes on exercises, and plans a coach saves to use again.
-- Safe to run more than once. Run after mesotrack_setup.sql.

-- 1. STARTING QUESTIONS
-- What a new client tells their coach, one set of answers per coaching. The coach can read it while coaching lasts.
create table if not exists public.client_answers (
  link_id uuid primary key references public.coach_clients(id) on delete cascade,
  client_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  injuries text not null default '' check (char_length(injuries) <= 500),
  health text not null default '' check (char_length(health) <= 500),
  avoid_foods text not null default '' check (char_length(avoid_foods) <= 500),
  experience text not null check (experience in ('new', 'some', 'experienced')),
  days smallint not null check (days between 1 and 7),
  place text not null check (place in ('gym', 'home', 'both')),
  updated_at timestamptz not null default now()
);
create index if not exists client_answers_client on public.client_answers (client_id);
alter table public.client_answers enable row level security;
revoke all on public.client_answers from anon, authenticated;
grant select, insert, update on public.client_answers to authenticated;

drop policy if exists "client_answers_read" on public.client_answers;
create policy "client_answers_read" on public.client_answers
  for select to authenticated using (client_id = (select auth.uid()) or exists (
    select 1 from public.coach_clients c
    where c.id = link_id and c.coach_id = (select auth.uid()) and c.status = 'active'));
drop policy if exists "client_answers_add" on public.client_answers;
create policy "client_answers_add" on public.client_answers
  for insert to authenticated with check (client_id = (select auth.uid()) and exists (
    select 1 from public.coach_clients c
    where c.id = link_id and c.client_id = (select auth.uid()) and c.status = 'active'));
drop policy if exists "client_answers_change" on public.client_answers;
create policy "client_answers_change" on public.client_answers
  for update to authenticated using (client_id = (select auth.uid()))
  with check (client_id = (select auth.uid()) and exists (
    select 1 from public.coach_clients c
    where c.id = link_id and c.client_id = (select auth.uid()) and c.status = 'active'));

-- 2. NOTES ON EXERCISES
-- The coach's tip goes in cue_override, which was already there. The client can write back.
alter table public.routine_slots add column if not exists video_url text;
alter table public.routine_slots add column if not exists client_note text;
-- True until the coach has read it.
alter table public.routine_slots add column if not exists client_note_new boolean not null default false;
alter table public.routine_slots drop constraint if exists routine_slots_notes_check;
alter table public.routine_slots add constraint routine_slots_notes_check check (
  (video_url is null or (char_length(video_url) <= 300 and video_url ~ '^https://'))
  and (client_note is null or char_length(client_note) <= 500)) not valid;

-- 3. SAVED PLANS
create table if not exists public.coach_templates (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('workout', 'diet')),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  data jsonb not null check (octet_length(data::text) < 65536),
  created_at timestamptz not null default now()
);
create index if not exists coach_templates_coach on public.coach_templates (coach_id, kind);
alter table public.coach_templates enable row level security;
revoke all on public.coach_templates from anon, authenticated;
grant select, insert, delete on public.coach_templates to authenticated;
drop policy if exists "coach_templates_own" on public.coach_templates;
create policy "coach_templates_own" on public.coach_templates
  for all to authenticated using (coach_id = (select auth.uid())) with check (coach_id = (select auth.uid()));

notify pgrst, 'reload schema';
