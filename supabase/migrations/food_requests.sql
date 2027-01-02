-- A client asks their coach about food that isn't in the plan, or says they already ate it.
-- The coach answers, with new portions for the rest of that day. Also phone alerts for both.
-- Safe to run more than once. Run after coach_diet_plans.sql and checkin_pictures.sql.

create table if not exists public.food_requests (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.coach_clients(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  -- The client's own date and clock, and where the day is in their diet.
  on_date date not null,
  utc_offset smallint not null check (utc_offset between -840 and 840),
  week smallint not null check (week between 1 and 999),
  day smallint not null check (day between 1 and 7),
  -- The planned meal it takes the place of, or 'extra'.
  meal text not null check (char_length(meal) between 1 and 60),
  meal_title text not null check (char_length(meal_title) between 1 and 60),
  foods jsonb not null check (jsonb_typeof(foods) = 'array' and octet_length(foods::text) < 6000),
  photo text,
  note text not null default '' check (char_length(note) <= 300),
  ate boolean not null default false,
  created_at timestamptz not null default now(),
  status text not null default 'waiting' check (status in ('waiting', 'yes', 'no')),
  -- New portions by planned item: {"<item>": {"name", "from", "to", "coach": true}}
  fit jsonb not null default '{}' check (jsonb_typeof(fit) = 'object' and octet_length(fit::text) < 6000),
  reply text not null default '' check (char_length(reply) <= 500),
  answered_at timestamptz,
  seen_at timestamptz,
  -- The last thing an alert was sent for: 1 asked, 2 already ate it, 3 answered.
  alerted smallint not null default 0
);
create index if not exists food_requests_link on public.food_requests (link_id, created_at desc);
create index if not exists food_requests_client on public.food_requests (client_id, created_at desc);
create index if not exists food_requests_photo on public.food_requests (photo) where photo is not null;

alter table public.food_requests enable row level security;
revoke all on public.food_requests from anon, authenticated;
grant select on public.food_requests to authenticated;

-- Changes only go through the functions below. A coach loses access when coaching ends.
drop policy if exists "food_requests_read" on public.food_requests;
create policy "food_requests_read" on public.food_requests
  for select to authenticated using (client_id = (select auth.uid()) or exists (
    select 1 from public.coach_clients c
    where c.id = link_id and c.coach_id = (select auth.uid()) and c.status = 'active'));

-- Pictures of the food. Private, and nobody can open them after 30 days.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('food-photos', 'food-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Files are client/coaching/picture.jpg.
drop policy if exists "food_photos_add" on storage.objects;
create policy "food_photos_add" on storage.objects for insert to authenticated with check (
  bucket_id = 'food-photos' and (storage.foldername(objects.name))[1] = (select auth.uid())::text
  and objects.name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
  and exists (select 1 from public.coach_clients c where c.id::text = (storage.foldername(objects.name))[2]
    and c.client_id = (select auth.uid()) and c.status = 'active'));
drop policy if exists "food_photos_delete" on storage.objects;
create policy "food_photos_delete" on storage.objects for delete to authenticated using (
  bucket_id = 'food-photos' and (storage.foldername(objects.name))[1] = (select auth.uid())::text);
drop policy if exists "food_photos_read" on storage.objects;
create policy "food_photos_read" on storage.objects for select to authenticated using (
  bucket_id = 'food-photos' and ((storage.foldername(objects.name))[1] = (select auth.uid())::text or (
    objects.created_at > now() - interval '30 days' and exists (
      select 1 from public.food_requests r join public.coach_clients c on c.id = r.link_id
      where r.photo = objects.name and c.coach_id = (select auth.uid()) and c.status = 'active'))));

create or replace function public.send_food_request(p_link uuid, p_date date, p_offset int, p_week int, p_day int,
  p_meal text, p_title text, p_foods jsonb, p_photo text, p_note text, p_ate boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  -- The lock makes the count below right when two arrive together.
  perform 1 from public.coach_clients c
    where c.id = p_link and c.client_id = auth.uid() and c.status = 'active' for update;
  if not found then raise exception 'You don''t have this coach any more.'; end if;
  if p_date is null or abs(p_date - (now() at time zone 'utc')::date) > 1 then
    raise exception 'Check the date on your phone and try again.';
  end if;
  if jsonb_typeof(p_foods) is distinct from 'array' or jsonb_array_length(p_foods) not between 1 and 20 then
    raise exception 'Add between 1 and 20 foods.';
  end if;
  if (select count(*) from public.food_requests r where r.link_id = p_link and r.created_at > now() - interval '1 day') >= 15 then
    raise exception 'That''s a lot for one day. Please message your coach instead.';
  end if;
  if p_photo is not null and (p_photo not like auth.uid()::text || '/' || p_link::text || '/%'
    or not exists (select 1 from storage.objects o where o.bucket_id = 'food-photos' and o.name = p_photo)) then
    raise exception 'Your picture didn''t arrive. Please try again.';
  end if;
  insert into public.food_requests (link_id, client_id, on_date, utc_offset, week, day, meal, meal_title, foods, photo, note, ate)
  values (p_link, auth.uid(), p_date, p_offset, p_week, p_day, p_meal, p_title, p_foods, p_photo, btrim(coalesce(p_note, '')), coalesce(p_ate, false))
  returning id into v_id;
  return v_id;
end $$;

-- The coach didn't answer in time, so the client ate it.
create or replace function public.ate_food_request(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.food_requests set ate = true where id = p_id and client_id = auth.uid() and status = 'waiting';
  if not found then raise exception 'Your coach has just answered. Look at the answer first.'; end if;
end $$;

create or replace function public.cancel_food_request(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.food_requests where id = p_id and client_id = auth.uid() and status = 'waiting';
  if not found then raise exception 'Your coach has just answered. Look at the answer first.'; end if;
end $$;

-- Yes, with the food as it is or changed, and the rest of the day. Or no.
create or replace function public.answer_food_request(p_id uuid, p_yes boolean, p_foods jsonb, p_fit jsonb, p_reply text, p_ate boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.food_requests;
begin
  select q.* into r from public.food_requests q join public.coach_clients c on c.id = q.link_id
    where q.id = p_id and c.coach_id = auth.uid() and c.status = 'active' for update of q;
  if not found then raise exception 'This request isn''t there any more.'; end if;
  if r.status <> 'waiting' then raise exception 'You''ve already answered this.'; end if;
  -- p_ate is what the coach saw. What's eaten can't be refused or made smaller.
  if r.ate and not coalesce(p_ate, false) then raise exception 'They''ve just eaten it. Look again before you send the rest of the day.'; end if;
  if r.ate and not coalesce(p_yes, false) then raise exception 'They''ve already eaten it, so there''s no yes or no to give.'; end if;
  if p_yes and not r.ate and (jsonb_typeof(p_foods) is distinct from 'array' or jsonb_array_length(p_foods) not between 1 and 20) then
    raise exception 'Keep between 1 and 20 foods.';
  end if;
  update public.food_requests set status = case when p_yes then 'yes' else 'no' end,
    foods = case when p_yes and not r.ate then p_foods else r.foods end,
    fit = case when p_yes then coalesce(p_fit, '{}') else '{}' end,
    reply = btrim(coalesce(p_reply, '')), answered_at = now(), seen_at = null
  where id = p_id;
end $$;

create or replace function public.see_food_answers()
returns void language sql security definer set search_path = '' as $$
  update public.food_requests set seen_at = now() where client_id = auth.uid() and status <> 'waiting' and seen_at is null;
$$;

-- PHONE ALERTS
-- Where to send them. The website locks each address before it's saved, so only the website can use it.
create table if not exists public.push_devices (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (id ~ '^[0-9a-f]{64}$'),
  sealed text not null check (char_length(sealed) < 3000),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;

create or replace function public.save_push_device(p_id text, p_sealed text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  -- A shared phone only gets alerts for whoever turned them on last.
  delete from public.push_devices where id = p_id;
  insert into public.push_devices (user_id, id, sealed) values (auth.uid(), p_id, p_sealed);
  -- The newest five: old phones drop off by themselves.
  delete from public.push_devices d where d.user_id = auth.uid() and d.id not in (
    select k.id from public.push_devices k where k.user_id = auth.uid() order by k.created_at desc, k.id limit 5);
end $$;
create or replace function public.forget_push_device(p_id text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_devices where user_id = auth.uid() and id = p_id;
$$;

-- Who to alert about a request. Gives each alert out once, so nobody can be flooded.
create or replace function public.food_alert(p_id uuid)
returns table (kind text, name text, meal text, link_id uuid, devices text[])
language plpgsql security definer set search_path = '' as $$
declare r public.food_requests; c public.coach_clients; v_stage int; v_to uuid;
begin
  select q.* into r from public.food_requests q where q.id = p_id for update;
  select l.* into c from public.coach_clients l where l.id = r.link_id and l.status = 'active';
  if c.id is null then return; end if;
  if r.status <> 'waiting' and c.coach_id = auth.uid() then
    v_stage := 3; v_to := c.client_id;
  elsif r.status = 'waiting' and c.client_id = auth.uid() then
    v_stage := case when r.ate then 2 else 1 end; v_to := c.coach_id;
  else return; end if;
  if r.alerted >= v_stage then return; end if;
  update public.food_requests q set alerted = v_stage where q.id = p_id;
  return query select
    case v_stage when 1 then 'asked' when 2 then 'ate' else r.status end,
    case when v_stage = 3 then (select p.name from public.coach_profiles p where p.user_id = c.coach_id) else c.client_name end,
    r.meal_title, r.link_id,
    coalesce((select array_agg(d.sealed) from public.push_devices d where d.user_id = v_to), '{}');
end $$;

revoke execute on function public.send_food_request(uuid, date, int, int, int, text, text, jsonb, text, text, boolean),
  public.ate_food_request(uuid), public.cancel_food_request(uuid),
  public.answer_food_request(uuid, boolean, jsonb, jsonb, text, boolean), public.see_food_answers(),
  public.save_push_device(text, text), public.forget_push_device(text), public.food_alert(uuid) from public, anon, authenticated;
grant execute on function public.send_food_request(uuid, date, int, int, int, text, text, jsonb, text, text, boolean),
  public.ate_food_request(uuid), public.cancel_food_request(uuid),
  public.answer_food_request(uuid, boolean, jsonb, jsonb, text, boolean), public.see_food_answers(),
  public.save_push_device(text, text), public.forget_push_device(text), public.food_alert(uuid) to authenticated;

notify pgrst, 'reload schema';
