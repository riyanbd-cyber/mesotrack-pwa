-- Video calls: a coach sets when they're free, their clients book a time, both join on Google Meet.
-- Run after coach_certification.sql. Safe to run more than once.

create table if not exists public.coach_call_settings (
  coach_id uuid primary key references public.coach_profiles(user_id) on delete cascade,
  meet_link text not null check (meet_link ~ '^https://meet\.google\.com/[A-Za-z0-9/_-]{3,80}$'),
  minutes int not null check (minutes in (15,20,30,45,60)),
  per_month int not null check (per_month between 1 and 31),
  timezone text not null,
  -- Free times each week: [{"d": 0-6 from Sunday, "from": minutes after midnight, "to": ...}]
  hours jsonb not null default '[]'
);

create table if not exists public.coach_calls (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.coach_clients(id) on delete cascade,
  coach_id uuid not null references public.coach_profiles(user_id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  topic text not null default '' check (char_length(topic) <= 300),
  status text not null default 'booked' check (status in ('booked','cancelled')),
  cancelled_by uuid,
  created_at timestamptz not null default now(),
  -- Empty while that person has news about this call.
  coach_seen_at timestamptz,
  client_seen_at timestamptz
);
create unique index if not exists coach_calls_one_per_time on public.coach_calls (coach_id, starts_at) where status = 'booked';
create index if not exists coach_calls_client on public.coach_calls (client_id, starts_at);
create index if not exists coach_calls_link on public.coach_calls (link_id);

-- Single times a coach has taken out of their week.
create table if not exists public.coach_busy (
  coach_id uuid not null references public.coach_profiles(user_id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  primary key (coach_id, starts_at)
);

alter table public.coach_call_settings enable row level security;
alter table public.coach_calls enable row level security;
alter table public.coach_busy enable row level security;
revoke all on public.coach_call_settings, public.coach_calls, public.coach_busy from anon, authenticated;
grant select on public.coach_call_settings, public.coach_calls to authenticated;

-- Changes only go through the functions below.
drop policy if exists "coach_call_settings_read" on public.coach_call_settings;
create policy "coach_call_settings_read" on public.coach_call_settings
  for select to authenticated using (coach_id = (select auth.uid()) or exists (
    select 1 from public.coach_clients c where c.coach_id = coach_call_settings.coach_id
      and c.client_id = (select auth.uid()) and c.status = 'active'));
drop policy if exists "coach_calls_read" on public.coach_calls;
create policy "coach_calls_read" on public.coach_calls
  for select to authenticated using (client_id = (select auth.uid()) or (coach_id = (select auth.uid()) and exists (
    select 1 from public.coach_clients c where c.id = link_id and c.status = 'active')));

create or replace function public.save_call_settings(p_meet text, p_minutes int, p_per_month int, p_timezone text, p_hours jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.coach_profiles p where p.user_id = auth.uid()) then raise exception 'Set up your coach page first'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_timezone) then raise exception 'We don''t know that time zone'; end if;
  if jsonb_typeof(p_hours) is distinct from 'array' or jsonb_array_length(p_hours) > 28 then raise exception 'Too many free times'; end if;
  if exists (select 1 from jsonb_to_recordset(p_hours) as h(d int, "from" int, "to" int)
    where h.d is null or h."from" is null or h."to" is null or h.d not between 0 and 6 or h."from" < 0 or h."to" > 1440) then
    raise exception 'Check your free times';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_hours) as h(d int, "from" int, "to" int) where h."to" - h."from" < p_minutes) then
    raise exception 'Each free time must end later than it starts, with room for one call';
  end if;
  if exists (select 1 from jsonb_array_elements(p_hours) with ordinality a(v, i), jsonb_array_elements(p_hours) with ordinality b(v, i)
    where a.i < b.i and (a.v->>'d')::int = (b.v->>'d')::int
      and (a.v->>'from')::int < (b.v->>'to')::int and (b.v->>'from')::int < (a.v->>'to')::int) then
    raise exception 'Two free times on the same day overlap';
  end if;
  insert into public.coach_call_settings as s (coach_id, meet_link, minutes, per_month, timezone, hours)
  values (auth.uid(), btrim(p_meet), p_minutes, p_per_month, p_timezone, p_hours)
  on conflict (coach_id) do update set meet_link = excluded.meet_link, minutes = excluded.minutes,
    per_month = excluded.per_month, timezone = excluded.timezone, hours = excluded.hours;
end $$;

-- The next two weeks. Clients see free, mine or booked. Only the coach can tell "busy" from "booked".
create or replace function public.get_call_slots(p_coach uuid)
returns table (starts_at timestamptz, ends_at timestamptz, state text)
language sql stable security definer set search_path = '' as $$
  with s as (
    select t.* from public.coach_call_settings t where t.coach_id = p_coach and (p_coach = auth.uid() or exists (
      select 1 from public.coach_clients c where c.coach_id = p_coach and c.client_id = auth.uid() and c.status = 'active'))
  ), slots as (
    select (x.day + make_interval(mins => m)) at time zone s.timezone as a, s.minutes
    from s cross join lateral (select (now() at time zone s.timezone)::date + i as day from generate_series(0, 13) i) x
    cross join lateral jsonb_to_recordset(s.hours) as h(d int, "from" int, "to" int)
    cross join lateral generate_series(h."from", h."to" - s.minutes, s.minutes) m
    where h.d = extract(dow from x.day)
  ), timed as (select a, a + make_interval(mins => minutes) as b from slots)
  select t.a, t.b, case
      when exists (select 1 from public.coach_calls k where k.coach_id = p_coach and k.client_id = auth.uid()
        and k.status = 'booked' and k.starts_at < t.b and k.ends_at > t.a) then 'mine'
      when exists (select 1 from public.coach_calls k where k.coach_id = p_coach
        and k.status = 'booked' and k.starts_at < t.b and k.ends_at > t.a) then 'booked'
      when exists (select 1 from public.coach_busy k where k.coach_id = p_coach and k.starts_at < t.b and k.ends_at > t.a)
        then case when p_coach = auth.uid() then 'busy' else 'booked' end
      else 'free' end
  from timed t
  where t.a > now() + case when p_coach = auth.uid() then interval '0' else interval '2 hours' end
  order by t.a;
$$;

create or replace function public.book_call(p_link uuid, p_starts timestamptz, p_topic text)
returns void language plpgsql security definer set search_path = '' as $$
declare link public.coach_clients; s public.coach_call_settings; slot record;
begin
  select * into link from public.coach_clients c where c.id = p_link and c.client_id = auth.uid() and c.status = 'active';
  if not found then raise exception 'You don''t have this coach any more'; end if;
  -- One booking at a time per coach, so two people can't take the same time.
  select * into s from public.coach_call_settings t where t.coach_id = link.coach_id for update;
  if not found then raise exception 'Your coach hasn''t set up calls yet'; end if;
  select * into slot from public.get_call_slots(link.coach_id) g where g.starts_at = p_starts;
  if not found or slot.state <> 'free' then raise exception 'That time was just taken. Please pick another one.'; end if;
  if (select count(*) from public.coach_calls k where k.link_id = p_link and k.status = 'booked'
      and date_trunc('month', k.starts_at at time zone s.timezone) = date_trunc('month', p_starts at time zone s.timezone)) >= s.per_month then
    raise exception 'You''ve booked all your calls for that month';
  end if;
  if (select count(*) from public.coach_calls k where k.link_id = p_link and k.created_at > now() - interval '1 day') >= 10 then
    raise exception 'Too many bookings today. Message your coach instead.';
  end if;
  insert into public.coach_calls (link_id, coach_id, client_id, starts_at, ends_at, topic, client_seen_at)
  values (p_link, link.coach_id, auth.uid(), slot.starts_at, slot.ends_at, btrim(coalesce(p_topic, '')), now());
end $$;

-- A coach can cancel until the call starts, a client until 3 hours before.
create or replace function public.cancel_call(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare k public.coach_calls;
begin
  select * into k from public.coach_calls c where c.id = p_id and auth.uid() in (c.coach_id, c.client_id) for update;
  if not found or k.status <> 'booked' then raise exception 'This call was already cancelled'; end if;
  if k.starts_at <= now() then raise exception 'This call has already started'; end if;
  if auth.uid() = k.client_id and k.starts_at < now() + interval '3 hours' then
    raise exception 'It''s less than 3 hours away. Message your coach instead.';
  end if;
  update public.coach_calls set status = 'cancelled', cancelled_by = auth.uid(),
      coach_seen_at = case when auth.uid() = coach_id then now() end,
      client_seen_at = case when auth.uid() = client_id then now() end
    where id = p_id;
end $$;

create or replace function public.see_calls() returns void
language sql security definer set search_path = '' as $$
  update public.coach_calls set coach_seen_at = case when coach_id = auth.uid() then coalesce(coach_seen_at, now()) else coach_seen_at end,
      client_seen_at = case when client_id = auth.uid() then coalesce(client_seen_at, now()) else client_seen_at end
    where (coach_id = auth.uid() and coach_seen_at is null) or (client_id = auth.uid() and client_seen_at is null);
$$;

-- The coach takes one free time out of their week, or puts it back.
create or replace function public.set_busy(p_starts timestamptz, p_busy boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare slot record;
begin
  perform 1 from public.coach_call_settings t where t.coach_id = auth.uid() for update;
  select * into slot from public.get_call_slots(auth.uid()) g where g.starts_at = p_starts;
  if not found or slot.state not in ('free','busy') then raise exception 'That time was just booked'; end if;
  if p_busy then
    insert into public.coach_busy values (auth.uid(), slot.starts_at, slot.ends_at) on conflict do nothing;
  else
    delete from public.coach_busy b where b.coach_id = auth.uid() and b.starts_at < slot.ends_at and b.ends_at > slot.starts_at;
  end if;
end $$;

-- When coaching ends, calls that haven't happened are cancelled and those times open up again.
create or replace function public.cancel_calls_when_ended() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.coach_calls set status = 'cancelled', cancelled_by = auth.uid()
    where link_id = new.id and status = 'booked' and starts_at > now();
  return new;
end $$;
drop trigger if exists coach_clients_end_calls on public.coach_clients;
create trigger coach_clients_end_calls after update of status on public.coach_clients
  for each row when (old.status = 'active' and new.status = 'ended') execute function public.cancel_calls_when_ended();

revoke execute on function public.save_call_settings(text, int, int, text, jsonb), public.get_call_slots(uuid),
  public.book_call(uuid, timestamptz, text), public.cancel_call(uuid), public.see_calls(),
  public.set_busy(timestamptz, boolean), public.cancel_calls_when_ended() from public, anon, authenticated;
grant execute on function public.save_call_settings(text, int, int, text, jsonb), public.get_call_slots(uuid),
  public.book_call(uuid, timestamptz, text), public.cancel_call(uuid), public.see_calls(),
  public.set_busy(timestamptz, boolean) to authenticated;

notify pgrst, 'reload schema';
