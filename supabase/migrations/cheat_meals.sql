-- Cheat meals: the coach gives one for a day, the client sends a picture of it, and the coach checks the numbers.
-- Takes the place of asking for other food on any day.
-- Safe to run more than once. Run after food_requests.sql and plate_photos.sql.

create table if not exists public.cheat_meals (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.coach_clients(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  on_date date not null,
  -- The planned meal it takes the place of, or 'extra'.
  meal text not null check (char_length(meal) between 1 and 60),
  meal_title text not null check (char_length(meal_title) between 1 and 60),
  note text not null default '' check (char_length(note) <= 300),
  -- Other portions for that day, the same shape as in food_requests.
  fit jsonb not null default '{}' check (jsonb_typeof(fit) = 'object' and octet_length(fit::text) < 6000),
  created_at timestamptz not null default now(),
  -- The client sent the picture.
  sent_at timestamptz,
  cancelled_at timestamptz,
  alerted boolean not null default false
);
-- One a day.
create unique index if not exists cheat_meals_day on public.cheat_meals (link_id, on_date) where cancelled_at is null;
create index if not exists cheat_meals_client on public.cheat_meals (client_id, on_date);

alter table public.cheat_meals enable row level security;
revoke all on public.cheat_meals from anon, authenticated;
grant select on public.cheat_meals to authenticated;
drop policy if exists "cheat_meals_read" on public.cheat_meals;
create policy "cheat_meals_read" on public.cheat_meals
  for select to authenticated using (client_id = (select auth.uid()) or exists (
    select 1 from public.coach_clients c
    where c.id = link_id and c.coach_id = (select auth.uid()) and c.status = 'active'));

alter table public.food_requests add column if not exists cheat_id uuid references public.cheat_meals(id) on delete cascade;
-- What was counted before the coach checked it.
alter table public.food_requests add column if not exists first_foods jsonb;
create unique index if not exists food_requests_cheat on public.food_requests (cheat_id);

-- A list of foods with a name and sensible numbers.
create or replace function public.good_foods(p_foods jsonb, p_least int)
returns boolean language plpgsql immutable set search_path = '' as $$
declare f jsonb; k text;
begin
  if jsonb_typeof(p_foods) is distinct from 'array' or jsonb_array_length(p_foods) not between p_least and 20 then return false; end if;
  for f in select * from jsonb_array_elements(p_foods) loop
    if jsonb_typeof(f -> 'name') is distinct from 'string' or char_length(f ->> 'name') not between 1 and 120 then return false; end if;
    foreach k in array array['kcal', 'p', 'c', 'f'] loop
      if jsonb_typeof(f -> k) is distinct from 'number' or (f ->> k)::numeric not between 0 and 20000 then return false; end if;
    end loop;
  end loop;
  return true;
end $$;

-- Gives a cheat meal, or changes the one already given for that day.
create or replace function public.plan_cheat_meal(p_link uuid, p_date date, p_meal text, p_title text, p_note text, p_fit jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_client uuid; v_id uuid;
begin
  select c.client_id into v_client from public.coach_clients c
    where c.id = p_link and c.coach_id = auth.uid() and c.status = 'active' for update;
  if not found then raise exception 'This person isn''t one of your current clients.'; end if;
  if p_date is null or p_date - (now() at time zone 'utc')::date not between -1 and 60 then
    raise exception 'Pick a day in the next 60 days.';
  end if;
  if (select count(*) from public.cheat_meals m where m.link_id = p_link and m.created_at > now() - interval '1 day') >= 20 then
    raise exception 'That''s a lot of changes for one day. Please try again tomorrow.';
  end if;
  update public.cheat_meals set cancelled_at = now()
    where link_id = p_link and on_date = p_date and cancelled_at is null and sent_at is null;
  if exists (select 1 from public.cheat_meals m where m.link_id = p_link and m.on_date = p_date and m.cancelled_at is null) then
    raise exception 'They''ve already sent the cheat meal for that day.';
  end if;
  insert into public.cheat_meals (link_id, client_id, on_date, meal, meal_title, note, fit)
  values (p_link, v_client, p_date, p_meal, p_title, btrim(coalesce(p_note, '')), coalesce(p_fit, '{}'))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.cancel_cheat_meal(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.cheat_meals m set cancelled_at = now() from public.coach_clients c
    where m.id = p_id and m.cancelled_at is null and m.sent_at is null
      and c.id = m.link_id and c.coach_id = auth.uid() and c.status = 'active';
  if not found then raise exception 'They''ve already sent this cheat meal.'; end if;
end $$;

-- The client's cheat meal, when it's the day for it. Late at night counts, so the day after works too.
create or replace function public.open_cheat_meal(p_cheat uuid, p_offset int)
returns public.cheat_meals language plpgsql security definer set search_path = '' as $$
declare m public.cheat_meals; v_today date := ((now() at time zone 'utc') + make_interval(mins => greatest(-840, least(840, coalesce(p_offset, 0)))))::date;
begin
  select q.* into m from public.cheat_meals q join public.coach_clients c on c.id = q.link_id
    where q.id = p_cheat and q.client_id = auth.uid() and c.status = 'active' and q.cancelled_at is null for update of q;
  if not found then raise exception 'Your coach changed this cheat meal. Close this and look again.'; end if;
  if m.sent_at is not null then raise exception 'You''ve already sent this cheat meal.'; end if;
  if v_today < m.on_date then raise exception 'It''s not the day for this cheat meal yet.'; end if;
  if v_today > m.on_date + 1 then raise exception 'The day for this cheat meal is over. Please message your coach.'; end if;
  return m;
end $$;

create or replace function public.send_cheat_meal(p_cheat uuid, p_offset int, p_week int, p_foods jsonb, p_photo text, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare m public.cheat_meals; v_id uuid;
begin
  m := public.open_cheat_meal(p_cheat, p_offset);
  -- Empty when the picture couldn't be read: the coach fills it in.
  if not public.good_foods(p_foods, 0) then raise exception 'That didn''t work. Please take the picture again.'; end if;
  if p_photo is null or p_photo not like auth.uid()::text || '/' || m.link_id::text || '/%'
    or not exists (select 1 from storage.objects o where o.bucket_id = 'food-photos' and o.name = p_photo) then
    raise exception 'Your picture didn''t arrive. Please try again.';
  end if;
  insert into public.food_requests (link_id, client_id, on_date, utc_offset, week, day, meal, meal_title, foods, first_foods, photo, note, ate, cheat_id)
  values (m.link_id, m.client_id, m.on_date, p_offset, p_week, extract(dow from m.on_date)::int + 1, m.meal, m.meal_title,
    p_foods, p_foods, p_photo, btrim(coalesce(p_note, '')), true, m.id)
  returning id into v_id;
  update public.cheat_meals set sent_at = now() where id = m.id;
  return v_id;
end $$;

-- Takes the picture back, to send another one. Only until the coach has checked it.
create or replace function public.cancel_food_request(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_cheat uuid;
begin
  delete from public.food_requests where id = p_id and client_id = auth.uid() and status = 'waiting' returning cheat_id into v_cheat;
  if not found then raise exception 'Your coach has just checked it. Look at the answer first.'; end if;
  update public.cheat_meals set sent_at = null where id = v_cheat;
end $$;

-- The coach's numbers for the food, and the rest of that day.
create or replace function public.check_cheat_meal(p_id uuid, p_foods jsonb, p_fit jsonb, p_reply text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.food_requests;
begin
  select q.* into r from public.food_requests q join public.coach_clients c on c.id = q.link_id
    where q.id = p_id and c.coach_id = auth.uid() and c.status = 'active' for update of q;
  if not found then raise exception 'They''ve taken this picture back. Look again in a moment.'; end if;
  if r.status <> 'waiting' then raise exception 'You''ve already checked this.'; end if;
  if not public.good_foods(p_foods, 1) then raise exception 'Add between 1 and 20 foods.'; end if;
  update public.food_requests set status = 'yes', foods = p_foods, fit = coalesce(p_fit, '{}'),
    reply = btrim(coalesce(p_reply, '')), answered_at = now(), seen_at = null
  where id = p_id;
end $$;

-- Asking for other food on any day is gone.
drop function if exists public.send_food_request(uuid, date, int, int, int, text, text, jsonb, text, text, boolean);
drop function if exists public.ate_food_request(uuid);
drop function if exists public.answer_food_request(uuid, boolean, jsonb, jsonb, text, boolean);

-- Who to tell about a new cheat meal. Once.
create or replace function public.cheat_alert(p_id uuid)
returns table (name text, meal text, on_date date, devices text[])
language plpgsql security definer set search_path = '' as $$
declare m public.cheat_meals;
begin
  update public.cheat_meals q set alerted = true from public.coach_clients c
    where q.id = p_id and not q.alerted and q.cancelled_at is null and c.id = q.link_id and c.coach_id = auth.uid() and c.status = 'active'
    returning q.* into m;
  if m.id is null then return; end if;
  return query select (select p.name from public.coach_profiles p where p.user_id = auth.uid()), m.meal_title, m.on_date,
    coalesce((select array_agg(d.sealed) from public.push_devices d where d.user_id = m.client_id), '{}');
end $$;

-- PICTURES READ FOR A CHEAT MEAL
-- They don't use up the client's own photos. Five tries for each cheat meal, and the site's monthly limit still counts.
alter table public.photo_scans add column if not exists cheat_id uuid references public.cheat_meals(id) on delete set null;
-- Stays true when the cheat meal is gone.
alter table public.photo_scans add column if not exists for_cheat boolean not null default false;

create or replace function public.photo_allowance()
returns table (plan text, left_count integer, site_full boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  lim public.photo_limits;
  used_today integer;
  today timestamptz := date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka';
  month timestamptz := date_trunc('month', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka';
begin
  if me is null then raise exception 'Sign in first'; end if;
  select * into strict lim from public.photo_limits;
  -- Unreadable photos cost money too, so the site's limit counts them.
  site_full := (select count(*) from public.photo_scans s where s.created_at >= month) >= lim.site_monthly;
  select count(*) into used_today from public.photo_scans s
    where s.user_id = me and s.released_at is null and not s.for_cheat and s.created_at >= today;
  if public.is_site_admin() then
    plan := 'owner';
    left_count := greatest(0, lim.owner_daily - used_today);
  elsif exists (select 1 from public.subscriptions p where p.user_id = me and p.ends_at > now()) then
    plan := 'paid';
    left_count := greatest(0, lim.paid_daily - used_today);
  else
    plan := 'free';
    left_count := greatest(0, lim.free_total
      - (select count(*) from public.photo_scans s where s.user_id = me and s.released_at is null and not s.for_cheat)::integer);
  end if;
  return next;
end $$;

create or replace function public.use_cheat_photo(p_cheat uuid, p_offset int)
returns table (scan_id uuid, left_count integer, site_full boolean)
language plpgsql security definer set search_path = '' as $$
begin
  -- Also locks the cheat meal, so two pictures sent together can't both use the last try.
  perform public.open_cheat_meal(p_cheat, p_offset);
  select a.site_full into site_full from public.photo_allowance() a;
  left_count := greatest(0, 5 - (select count(*) from public.photo_scans s where s.cheat_id = p_cheat)::integer);
  if left_count > 0 and not site_full then
    insert into public.photo_scans (user_id, cheat_id, for_cheat) values (auth.uid(), p_cheat, true) returning id into scan_id;
    left_count := left_count - 1;
  end if;
  return next;
end $$;

revoke execute on function public.good_foods(jsonb, int), public.open_cheat_meal(uuid, int),
  public.plan_cheat_meal(uuid, date, text, text, text, jsonb), public.cancel_cheat_meal(uuid),
  public.send_cheat_meal(uuid, int, int, jsonb, text, text), public.cancel_food_request(uuid),
  public.check_cheat_meal(uuid, jsonb, jsonb, text), public.cheat_alert(uuid),
  public.photo_allowance(), public.use_cheat_photo(uuid, int) from public, anon, authenticated;
grant execute on function public.plan_cheat_meal(uuid, date, text, text, text, jsonb), public.cancel_cheat_meal(uuid),
  public.send_cheat_meal(uuid, int, int, jsonb, text, text), public.cancel_food_request(uuid),
  public.check_cheat_meal(uuid, jsonb, jsonb, text), public.cheat_alert(uuid),
  public.photo_allowance(), public.use_cheat_photo(uuid, int) to authenticated;

notify pgrst, 'reload schema';
