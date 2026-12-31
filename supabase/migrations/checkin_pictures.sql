-- Check-in day, fasted weight and four pictures a week, for the coach to compare.
-- Safe to run more than once. Run after weekly_checkins.sql.

-- The coach picks the day: 0 is Sunday. Empty means any day, once a week.
alter table public.coach_clients add column if not exists checkin_day smallint check (checkin_day between 0 and 6);
-- The client's own date, and the folder their four pictures are in.
alter table public.coach_checkins add column if not exists checked_on date;
alter table public.coach_checkins add column if not exists photos text;

-- Private: nothing in here has a public address.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checkin-photos', 'checkin-photos', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Folders are client/coaching/check-in. Clients add and delete their own; they can't be changed.
drop policy if exists "checkin_photos_add" on storage.objects;
create policy "checkin_photos_add" on storage.objects for insert to authenticated with check (
  bucket_id = 'checkin-photos' and (storage.foldername(objects.name))[1] = (select auth.uid())::text
  and objects.name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/(front|right|back|left)\.jpg$'
  and exists (select 1 from public.coach_clients c where c.id::text = (storage.foldername(objects.name))[2]
    and c.client_id = (select auth.uid()) and c.status = 'active'));
drop policy if exists "checkin_photos_delete" on storage.objects;
create policy "checkin_photos_delete" on storage.objects for delete to authenticated using (
  bucket_id = 'checkin-photos' and (storage.foldername(objects.name))[1] = (select auth.uid())::text);
-- A coach sees them once the check-in is sent, and only while they coach this person.
drop policy if exists "checkin_photos_read" on storage.objects;
create policy "checkin_photos_read" on storage.objects for select to authenticated using (
  bucket_id = 'checkin-photos' and ((storage.foldername(objects.name))[1] = (select auth.uid())::text or exists (
    select 1 from public.coach_checkins k join public.coach_clients c on c.id = k.link_id
    where k.photos = array_to_string(storage.foldername(objects.name), '/')
      and c.coach_id = (select auth.uid()) and c.status = 'active')));
create index if not exists coach_checkins_photos on public.coach_checkins (photos) where photos is not null;

create or replace function public.set_checkin_day(p_link uuid, p_day int)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.coach_clients set checkin_day = p_day where id = p_link and coach_id = auth.uid() and status = 'active';
  if not found then raise exception 'This person isn''t one of your current clients.'; end if;
end $$;

create or replace function public.send_weekly_checkin(p_link uuid, p_today date, p_weight numeric, p_photos text, p_plan int,
  p_energy int, p_sleep int, p_hunger int, p_pain text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_day int; v_last date;
begin
  -- The lock stops a double tap from sending two.
  select c.checkin_day into v_day from public.coach_clients c
    where c.id = p_link and c.client_id = auth.uid() and c.status = 'active' for update;
  if not found then raise exception 'You don''t have this coach any more.'; end if;
  if p_today is null or abs(p_today - (now() at time zone 'utc')::date) > 1 then
    raise exception 'Check the date on your phone and try again.';
  end if;
  if p_weight is null then raise exception 'Add your weight first.'; end if;
  -- Someone who misses the day can still send it on the two days after.
  if v_day is not null and (extract(dow from p_today)::int - v_day + 7) % 7 > 2 then
    raise exception 'It isn''t your check-in day yet.';
  end if;
  select max(coalesce(k.checked_on, k.created_at::date)) into v_last from public.coach_checkins k where k.link_id = p_link;
  if p_today - v_last < (case when v_day is null then 6 else 4 end) then
    raise exception 'You''ve already checked in this week.';
  end if;
  if p_photos is not null and (p_photos not like auth.uid()::text || '/' || p_link::text || '/%'
    or (select count(*) from storage.objects o where o.bucket_id = 'checkin-photos'
      and o.name in (p_photos || '/front.jpg', p_photos || '/right.jpg', p_photos || '/back.jpg', p_photos || '/left.jpg')) <> 4) then
    raise exception 'Your pictures didn''t all arrive. Please try again.';
  end if;
  insert into public.coach_checkins (link_id, client_id, checked_on, weight_kg, photos, plan, energy, sleep, hunger, pain, note)
  values (p_link, auth.uid(), p_today, p_weight, p_photos, p_plan, p_energy, p_sleep, p_hunger, btrim(coalesce(p_pain, '')), btrim(coalesce(p_note, '')));
end $$;

-- After a client deletes the files of one check-in.
create or replace function public.forget_checkin_photos(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.coach_checkins set photos = null where id = p_id and client_id = auth.uid();
$$;

revoke execute on function public.set_checkin_day(uuid, int), public.forget_checkin_photos(uuid),
  public.send_weekly_checkin(uuid, date, numeric, text, int, int, int, int, text, text) from public, anon, authenticated;
grant execute on function public.set_checkin_day(uuid, int), public.forget_checkin_photos(uuid),
  public.send_weekly_checkin(uuid, date, numeric, text, int, int, int, int, text, text) to authenticated;

notify pgrst, 'reload schema';
