-- Weekly check-ins: a client answers a few questions, their coach replies.
-- Safe to run more than once. Run after mesotrack_setup.sql.

create table if not exists public.coach_checkins (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.coach_clients(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  weight_kg numeric(5,1) check (weight_kg between 20 and 400),
  plan smallint not null check (plan between 1 and 5),
  energy smallint not null check (energy between 1 and 5),
  sleep smallint not null check (sleep between 1 and 5),
  hunger smallint not null check (hunger between 1 and 5),
  pain text not null default '' check (char_length(pain) <= 500),
  note text not null default '' check (char_length(note) <= 1500),
  created_at timestamptz not null default now(),
  reply text check (char_length(btrim(reply)) between 1 and 2000),
  replied_at timestamptz,
  reply_seen_at timestamptz
);
create index if not exists coach_checkins_link on public.coach_checkins (link_id, created_at desc);
create index if not exists coach_checkins_client on public.coach_checkins (client_id);

alter table public.coach_checkins enable row level security;
revoke all on public.coach_checkins from anon, authenticated;
grant select on public.coach_checkins to authenticated;

-- Changes only go through the functions below. A coach loses access when coaching ends.
drop policy if exists "coach_checkins_read" on public.coach_checkins;
create policy "coach_checkins_read" on public.coach_checkins
  for select to authenticated using (client_id = (select auth.uid()) or exists (
    select 1 from public.coach_clients c
    where c.id = link_id and c.coach_id = (select auth.uid()) and c.status = 'active'));

create or replace function public.send_checkin(p_link uuid, p_weight numeric, p_plan int, p_energy int, p_sleep int,
  p_hunger int, p_pain text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- The lock stops a double tap from sending two.
  perform 1 from public.coach_clients c
    where c.id = p_link and c.client_id = auth.uid() and c.status = 'active' for update;
  if not found then raise exception 'You don''t have this coach any more.'; end if;
  if exists (select 1 from public.coach_checkins k where k.link_id = p_link and k.created_at > now() - interval '6 days') then
    raise exception 'You''ve already checked in this week.';
  end if;
  insert into public.coach_checkins (link_id, client_id, weight_kg, plan, energy, sleep, hunger, pain, note)
  values (p_link, auth.uid(), p_weight, p_plan, p_energy, p_sleep, p_hunger, btrim(coalesce(p_pain, '')), btrim(coalesce(p_note, '')));
end $$;

create or replace function public.reply_checkin(p_id uuid, p_reply text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.coach_checkins k set reply = btrim(p_reply), replied_at = now(), reply_seen_at = null
  where k.id = p_id and exists (select 1 from public.coach_clients c
    where c.id = k.link_id and c.coach_id = auth.uid() and c.status = 'active');
  if not found then raise exception 'This person isn''t one of your current clients.'; end if;
end $$;

create or replace function public.see_checkin_replies(p_link uuid)
returns void language sql security definer set search_path = '' as $$
  update public.coach_checkins k set reply_seen_at = now()
  where k.link_id = p_link and k.client_id = auth.uid() and k.replied_at is not null and k.reply_seen_at is null;
$$;

revoke execute on function public.send_checkin(uuid, numeric, int, int, int, int, text, text),
  public.reply_checkin(uuid, text), public.see_checkin_replies(uuid) from public, anon, authenticated;
grant execute on function public.send_checkin(uuid, numeric, int, int, int, int, text, text),
  public.reply_checkin(uuid, text), public.see_checkin_replies(uuid) to authenticated;

notify pgrst, 'reload schema';
