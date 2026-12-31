-- Diet plans written by a coach, and the lock that keeps them as the coach made them.
-- Safe to run more than once. Run after mesotrack_setup.sql.

-- A coach's plan is one more key in diet_data: {meals, note, coachName, locked, sentAt, coach}
alter table public.diet_data drop constraint if exists diet_data_key_check;
alter table public.diet_data add constraint diet_data_key_check
  check (key ~ '^(profile|plan|weeks|swaps:[0-9]{1,3}|day:[0-9]{1,3}:[1-7])$');
alter table public.diet_data drop constraint if exists diet_data_value_check;
alter table public.diet_data add constraint diet_data_value_check
  check (value is null or octet_length(value::text) < case when key = 'plan' then 24576 else 8192 end);

drop policy if exists "diet_data_coach_insert" on public.diet_data;
create policy "diet_data_coach_insert" on public.diet_data
  for insert to authenticated with check (key in ('profile', 'plan') and public.is_my_client(user_id));
drop policy if exists "diet_data_coach_update" on public.diet_data;
create policy "diet_data_coach_update" on public.diet_data
  for update to authenticated
  using (key in ('profile', 'plan') and public.is_my_client(user_id))
  with check (key in ('profile', 'plan') and public.is_my_client(user_id));

-- Keeps clients from changing what their coach decided. It skips those changes instead of raising an
-- error: the app sends everything it saved offline together, and one error would hold back the rest.
create or replace function public.guard_diet_plan() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  coach_plan jsonb;
  kept jsonb;
begin
  -- Inside unlock_diet_plan below, which may run for a client who is leaving.
  if auth.uid() is null or pg_trigger_depth() > 1 then return new; end if;
  if auth.uid() <> new.user_id then
    -- Written by the coach: note who, so the lock only works while they are the coach.
    if new.key = 'plan' and jsonb_typeof(new.value) = 'object' then
      new.value := new.value || jsonb_build_object('coach', auth.uid());
    end if;
    return new;
  end if;

  if new.key <> 'plan' and new.key <> 'profile' and new.key !~ '^(swaps|day):' then return new; end if;
  select d.value into coach_plan from public.diet_data d
    join public.coach_clients c on c.client_id = d.user_id and c.status = 'active' and c.coach_id::text = d.value->>'coach'
    where d.user_id = new.user_id and d.key = 'plan';
  if new.key = 'plan' then
    -- Clients never write a plan; they can remove an old one once that coach is gone.
    if coach_plan is not null or new.value is not null then return null; end if;
    return new;
  end if;
  if coach_plan is null or coach_plan->>'locked' is distinct from 'true' then return new; end if;

  if new.key like 'swaps:%' then return null; end if;
  if new.key like 'day:%' then
    if jsonb_typeof(new.value) = 'object' then new.value := new.value - 'swaps'; end if;
    return new;
  end if;
  if new.value is null then return null; end if;
  -- The profile: new weight and measurements are fine, the goal and targets stay.
  select d.value into kept from public.diet_data d where d.user_id = new.user_id and d.key = 'profile';
  if jsonb_typeof(new.value) = 'object' and jsonb_typeof(kept) = 'object' then
    new.value := (new.value - 'goal' - 'targets') || jsonb_strip_nulls(jsonb_build_object('goal', kept->'goal', 'targets', kept->'targets'));
  end if;
  return new;
end $$;
revoke execute on function public.guard_diet_plan() from public, anon, authenticated;

drop trigger if exists guard_diet_plan on public.diet_data;
create trigger guard_diet_plan before insert or update on public.diet_data
  for each row execute function public.guard_diet_plan();

-- When coaching ends the client keeps the plan, and can change it.
create or replace function public.unlock_diet_plan() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.diet_data d set value = d.value || '{"locked": false, "ended": true}', updated_at = now()
    where d.user_id = old.client_id and d.key = 'plan' and d.value->>'coach' = old.coach_id::text;
  return null;
end $$;
revoke execute on function public.unlock_diet_plan() from public, anon, authenticated;

drop trigger if exists unlock_diet_plan on public.coach_clients;
create trigger unlock_diet_plan after update of status on public.coach_clients
  for each row when (old.status = 'active' and new.status <> 'active') execute function public.unlock_diet_plan();
drop trigger if exists unlock_diet_plan_gone on public.coach_clients;
create trigger unlock_diet_plan_gone after delete on public.coach_clients
  for each row when (old.status = 'active') execute function public.unlock_diet_plan();

notify pgrst, 'reload schema';
