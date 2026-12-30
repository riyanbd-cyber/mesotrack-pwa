-- bKash: clients pay a coach directly, then send the transaction ID for the coach to check.
-- Run after mesotrack_features.sql. Safe to run more than once.

-- 1. The coach's personal bKash number. Kept out of the public coach page: only signed-in people can ask for it.
create table if not exists public.coach_bkash (
  coach_id uuid primary key default auth.uid() references public.coach_profiles(user_id) on delete cascade,
  number text not null check (number ~ '^01[3-9][0-9]{8}$')
);
alter table public.coach_bkash enable row level security;
revoke all on public.coach_bkash from anon, authenticated;
grant select, insert, update, delete on public.coach_bkash to authenticated;
drop policy if exists "coach_bkash_own" on public.coach_bkash;
create policy "coach_bkash_own" on public.coach_bkash
  for all to authenticated
  using (coach_id = (select auth.uid())) with check (coach_id = (select auth.uid()));

-- 2. Transaction IDs clients send. Changes only go through the functions below.
create table if not exists public.payment_claims (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.coach_clients(id) on delete cascade,
  coach_id uuid not null references public.coach_profiles(user_id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  trx_id text not null check (trx_id ~ '^[A-Z0-9]{10}$'),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected')),
  created_at timestamptz not null default now()
);
-- One ID can't pay twice, and only one waits at a time.
create unique index if not exists payment_claims_trx on public.payment_claims (coach_id, trx_id) where status <> 'rejected';
create unique index if not exists payment_claims_waiting on public.payment_claims (link_id) where status = 'pending';
create index if not exists payment_claims_client on public.payment_claims (client_id);
alter table public.payment_claims enable row level security;
revoke all on public.payment_claims from anon, authenticated;
grant select on public.payment_claims to authenticated;
drop policy if exists "payment_claims_read" on public.payment_claims;
create policy "payment_claims_read" on public.payment_claims
  for select to authenticated
  using (coach_id = (select auth.uid()) or client_id = (select auth.uid()));

-- The number, for a signed-in person who may join this coach or is already with them.
create or replace function public.get_bkash(p_coach uuid) returns text
language sql stable security definer set search_path = '' as $$
  select b.number from public.coach_bkash b join public.coach_profiles p on p.user_id = b.coach_id
  where b.coach_id = p_coach and p.currency = 'BDT' and auth.uid() is not null
    and (p.accepting or exists (select 1 from public.coach_clients c
      where c.coach_id = p_coach and c.client_id = auth.uid() and c.status in ('requested','active')));
$$;

create or replace function public.send_payment(p_link uuid, p_trx text)
returns void language plpgsql security definer set search_path = '' as $$
declare link public.coach_clients; trx text := upper(regexp_replace(p_trx, '\s', '', 'g'));
begin
  select * into link from public.coach_clients c
    where c.id = p_link and c.client_id = auth.uid() and c.status in ('requested','active') for update;
  if not found then raise exception 'You don''t have a coach to pay'; end if;
  if link.monthly_fee <= 0 then raise exception 'This coach is free'; end if;
  if trx !~ '^[A-Z0-9]{10}$' then
    raise exception 'A bKash transaction ID has 10 letters and numbers. Check it and try again.';
  end if;
  if exists (select 1 from public.payment_claims p where p.link_id = p_link and p.status = 'pending') then
    raise exception 'Your last payment is still being checked';
  end if;
  if (select count(*) from public.payment_claims p where p.link_id = p_link and p.created_at > now() - interval '1 day') >= 5 then
    raise exception 'Too many tries today. Message your coach or try again tomorrow.';
  end if;
  -- An ID left behind on a request that was declined or cancelled may be sent again.
  update public.payment_claims p set status = 'rejected'
    where p.client_id = auth.uid() and p.coach_id = link.coach_id and p.trx_id = trx and p.status = 'pending'
      and exists (select 1 from public.coach_clients c where c.id = p.link_id and c.status in ('declined','ended'));
  begin
    insert into public.payment_claims (link_id, coach_id, client_id, amount, trx_id)
    values (p_link, link.coach_id, auth.uid(), link.monthly_fee, trx);
  exception when unique_violation then
    raise exception 'That transaction ID has already been sent';
  end;
end $$;

-- Ask to join and send the payment together, so neither is saved without the other.
create or replace function public.request_coach_paid(p_coach uuid, p_name text, p_contact text, p_goal text, p_trx text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.request_coach(p_coach, p_name, p_contact, p_goal);
  perform public.send_payment((select c.id from public.coach_clients c
    where c.coach_id = p_coach and c.client_id = auth.uid() and c.status = 'requested'), p_trx);
end $$;

-- The coach found the money (or didn't). Finding it records the payment and accepts a waiting client.
create or replace function public.answer_payment(p_id uuid, p_received boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare claim public.payment_claims; who text;
begin
  update public.payment_claims set status = case when p_received then 'confirmed' else 'rejected' end
    where id = p_id and coach_id = auth.uid() and status = 'pending' returning * into claim;
  if not found then raise exception 'This payment was already answered'; end if;
  if not p_received then return; end if;
  update public.coach_clients set status = 'active', started_at = now()
    where id = claim.link_id and status = 'requested';
  select c.client_name into who from public.coach_clients c where c.id = claim.link_id;
  insert into public.coach_payments (coach_id, link_id, client_name, amount, paid_on, note)
  values (claim.coach_id, claim.link_id, who, claim.amount,
    (claim.created_at at time zone 'Asia/Dhaka')::date, 'bKash ' || claim.trx_id);
end $$;

revoke execute on function public.get_bkash(uuid), public.send_payment(uuid, text),
  public.request_coach_paid(uuid, text, text, text, text), public.answer_payment(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.get_bkash(uuid), public.send_payment(uuid, text),
  public.request_coach_paid(uuid, text, text, text, text), public.answer_payment(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
