-- Plate photos: counts each person's photos and stops at the limits. Run after mesotrack_features.sql. Safe to run more than once.
-- The photo itself is never stored.

create table if not exists public.photo_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Set when the photo couldn't be read, so it doesn't use one up.
  released_at timestamptz
);
create index if not exists photo_scans_user on public.photo_scans (user_id, created_at desc);
create index if not exists photo_scans_newest on public.photo_scans (created_at desc);

-- People who have paid, and until when.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ends_at timestamptz not null
);

-- The limits, in one row that can be changed in Supabase without touching the site.
create table if not exists public.photo_limits (
  id boolean primary key default true check (id),
  free_total integer not null default 5,
  paid_daily integer not null default 5,
  owner_daily integer not null default 50,
  -- All photos on the whole site in a month. This is what stops a surprise bill.
  site_monthly integer not null default 5000
);
insert into public.photo_limits default values on conflict (id) do nothing;

alter table public.photo_scans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.photo_limits enable row level security;
revoke all on public.photo_scans, public.subscriptions, public.photo_limits from anon, authenticated;

-- plan is owner, paid or free. left_count is how many photos this person can still take: today, or ever on free.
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
    where s.user_id = me and s.released_at is null and s.created_at >= today;
  if public.is_site_admin() then
    plan := 'owner';
    left_count := greatest(0, lim.owner_daily - used_today);
  elsif exists (select 1 from public.subscriptions p where p.user_id = me and p.ends_at > now()) then
    plan := 'paid';
    left_count := greatest(0, lim.paid_daily - used_today);
  else
    plan := 'free';
    left_count := greatest(0, lim.free_total
      - (select count(*) from public.photo_scans s where s.user_id = me and s.released_at is null)::integer);
  end if;
  return next;
end $$;

-- Uses up one photo before it is read. scan_id is empty when none are left.
create or replace function public.use_photo()
returns table (scan_id uuid, plan text, left_count integer, site_full boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  -- One at a time per person, so two photos sent together can't both use the last one.
  perform pg_advisory_xact_lock(hashtextextended('photo:' || auth.uid()::text, 0));
  select a.plan, a.left_count, a.site_full into plan, left_count, site_full from public.photo_allowance() a;
  if left_count > 0 and not site_full then
    insert into public.photo_scans (user_id) values (auth.uid()) returning id into scan_id;
    left_count := left_count - 1;
  end if;
  return next;
end $$;

-- Gives a photo back when it couldn't be read. At most 3 a day, and only straight afterwards.
create or replace function public.give_photo_back(p_scan uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtextextended('photo:' || auth.uid()::text, 0));
  if (select count(*) from public.photo_scans s
      where s.user_id = auth.uid() and s.released_at > now() - interval '1 day') < 3 then
    update public.photo_scans s set released_at = now()
    where s.id = p_scan and s.user_id = auth.uid() and s.released_at is null
      and s.created_at > now() - interval '2 minutes';
  end if;
end $$;

revoke execute on function public.photo_allowance(), public.use_photo(), public.give_photo_back(uuid)
  from public, anon, authenticated;
grant execute on function public.photo_allowance(), public.use_photo(), public.give_photo_back(uuid) to authenticated;

notify pgrst, 'reload schema';
