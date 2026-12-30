-- Coaches need the site owner's approval before they can take clients. Three ways to get it:
--   certificate  a coaching certificate
--   athlete      international achievements, with proof
--   self         self-taught: they apply, the owner talks to them and decides
-- Run after bkash_payments.sql. Safe to run more than once. Clients who already have a coach keep them.

create table if not exists public.coach_certificates (
  coach_id uuid primary key references public.coach_profiles(user_id) on delete cascade,
  kind text not null check (kind in ('certificate','athlete','self')),
  -- The certificate and who gave it, or the achievement and the event. Empty for self-taught coaches.
  title text not null default '' check (char_length(title) <= 120),
  issuer text not null default '' check (char_length(issuer) <= 120),
  -- For the owner only: experience, and how to reach them.
  details text not null default '' check (char_length(details) <= 1500),
  contact text not null default '' check (char_length(contact) <= 120),
  number text not null default '' check (char_length(number) <= 80),
  link text not null default '' check (link = '' or (link ~ '^https://[^\s]+$' and char_length(link) <= 300)),
  expires_on date,
  -- A small JPEG in base64. Removed as soon as the owner has decided.
  photo text check (photo ~ '^[A-Za-z0-9+/]+=*$' and char_length(photo) <= 1500000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reason text not null default '' check (char_length(reason) <= 300),
  sent_at timestamptz not null default now(),
  decided_at timestamptz,
  check (kind = 'self' or (char_length(btrim(title)) >= 2 and char_length(btrim(issuer)) >= 2)),
  check (kind <> 'self' or (char_length(btrim(details)) >= 20 and char_length(btrim(contact)) >= 5))
);
alter table public.coach_certificates enable row level security;
revoke all on public.coach_certificates from anon, authenticated;
grant select on public.coach_certificates to authenticated;
drop policy if exists "coach_certificates_own" on public.coach_certificates;
create policy "coach_certificates_own" on public.coach_certificates
  for select to authenticated using (coach_id = (select auth.uid()));

create or replace function public.is_certified(p_coach uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.coach_certificates c where c.coach_id = p_coach and c.status = 'approved'
    and (c.expires_on is null or c.expires_on >= (now() at time zone 'Asia/Dhaka')::date));
$$;

-- What everyone may see: only approved certificates that haven't run out.
create or replace function public.get_certificates(p_coaches uuid[])
returns table (coach_id uuid, kind text, title text, issuer text)
language sql stable security definer set search_path = '' as $$
  select c.coach_id, c.kind, c.title, c.issuer from public.coach_certificates c
  where c.coach_id = any(p_coaches[1:200]) and public.is_certified(c.coach_id);
$$;

create or replace function public.submit_certificate(p_kind text, p_details text, p_contact text, p_title text, p_issuer text, p_number text, p_link text, p_expires date, p_photo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.coach_profiles p where p.user_id = auth.uid()) then
    raise exception 'Set up your coach page first';
  end if;
  if p_kind <> 'self' and coalesce(p_photo, '') = '' then raise exception 'Add a photo as proof'; end if;
  if p_kind = 'self' and (char_length(btrim(p_details)) < 20 or char_length(btrim(p_contact)) < 5) then
    raise exception 'Tell us a bit more about your experience and how to reach you';
  end if;
  if p_expires < (now() at time zone 'Asia/Dhaka')::date then raise exception 'This certificate has already expired'; end if;
  insert into public.coach_certificates as c (coach_id, kind, details, contact, title, issuer, number, link, expires_on, photo)
  values (auth.uid(), p_kind, btrim(p_details), btrim(p_contact), btrim(p_title), btrim(p_issuer), btrim(p_number), btrim(p_link), p_expires, nullif(p_photo, ''))
  on conflict (coach_id) do update set kind = excluded.kind, details = excluded.details, contact = excluded.contact, title = excluded.title, issuer = excluded.issuer, number = excluded.number,
    link = excluded.link, expires_on = excluded.expires_on, photo = excluded.photo,
    status = 'pending', reason = '', sent_at = clock_timestamp(), decided_at = null;
end $$;

-- For the site owner.
create or replace function public.admin_list_certificates()
returns table (coach_id uuid, name text, email text, kind text, details text, contact text, title text, issuer text, number text, link text,
  expires_on date, status text, reason text, sent_at timestamptz, has_photo boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_site_admin() then raise exception 'Only the site owner can do this'; end if;
  return query select c.coach_id, p.name, u.email::text, c.kind, c.details, c.contact, c.title, c.issuer, c.number, c.link, c.expires_on, c.status,
      c.reason, c.sent_at, c.photo is not null
    from public.coach_certificates c join public.coach_profiles p on p.user_id = c.coach_id join auth.users u on u.id = c.coach_id
    order by c.sent_at;
end $$;

create or replace function public.admin_certificate_photo(p_coach uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_site_admin() then raise exception 'Only the site owner can do this'; end if;
  return (select c.photo from public.coach_certificates c where c.coach_id = p_coach);
end $$;

-- p_sent makes sure the decision is about the certificate the owner was looking at.
create or replace function public.admin_review_certificate(p_coach uuid, p_sent timestamptz, p_approve boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_site_admin() then raise exception 'Only the site owner can do this'; end if;
  update public.coach_certificates set status = case when p_approve then 'approved' else 'rejected' end,
      reason = case when p_approve then '' else btrim(coalesce(p_reason, '')) end, photo = null, decided_at = now()
    where coach_id = p_coach and sent_at = p_sent and status <> case when p_approve then 'approved' else 'rejected' end;
  if not found then raise exception 'This application has changed. Reload the page and look again.'; end if;
end $$;

-- Nobody can join, or be accepted by, a coach who hasn't been approved, whichever way they try.
create or replace function public.require_certified_coach() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_certified(new.coach_id) then
    if new.coach_id = auth.uid() then raise exception 'You need to be approved as a coach before you can accept clients'; end if;
    raise exception 'This coach can''t take clients until they are approved';
  end if;
  return new;
end $$;
drop trigger if exists coach_clients_certified_join on public.coach_clients;
create trigger coach_clients_certified_join before insert on public.coach_clients
  for each row execute function public.require_certified_coach();
drop trigger if exists coach_clients_certified_accept on public.coach_clients;
create trigger coach_clients_certified_accept before update of status on public.coach_clients
  for each row when (old.status = 'requested' and new.status = 'active') execute function public.require_certified_coach();

-- The public list only shows approved coaches.
drop policy if exists "coach_profiles_read" on public.coach_profiles;
create policy "coach_profiles_read" on public.coach_profiles
  for select using ((listed and public.is_certified(user_id)) or user_id = (select auth.uid()));

-- As in bkash_payments.sql, but new people only get the number of an approved coach.
create or replace function public.get_bkash(p_coach uuid) returns text
language sql stable security definer set search_path = '' as $$
  select b.number from public.coach_bkash b join public.coach_profiles p on p.user_id = b.coach_id
  where b.coach_id = p_coach and p.currency = 'BDT' and auth.uid() is not null
    and ((p.accepting and public.is_certified(p_coach)) or exists (select 1 from public.coach_clients c
      where c.coach_id = p_coach and c.client_id = auth.uid() and c.status in ('requested','active')));
$$;

revoke execute on function public.is_certified(uuid), public.get_certificates(uuid[]),
  public.submit_certificate(text, text, text, text, text, text, text, date, text), public.admin_list_certificates(),
  public.admin_certificate_photo(uuid), public.admin_review_certificate(uuid, timestamptz, boolean, text),
  public.require_certified_coach() from public, anon, authenticated;
grant execute on function public.is_certified(uuid), public.get_certificates(uuid[]) to anon, authenticated;
grant execute on function public.submit_certificate(text, text, text, text, text, text, text, date, text), public.admin_list_certificates(),
  public.admin_certificate_photo(uuid), public.admin_review_certificate(uuid, timestamptz, boolean, text) to authenticated;

notify pgrst, 'reload schema';
