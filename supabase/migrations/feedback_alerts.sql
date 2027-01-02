-- The site owner gets an email for new feedback, and a dot until they've read it.
-- Safe to run more than once. Run after feedback.sql.

alter table public.feedback add column if not exists seen_at timestamptz;

-- Saves a message. True when the owner should also get an email: a few per person and day, so nobody can flood an inbox.
create or replace function public.send_feedback(p_body text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_mine int; v_all int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  -- One at a time, so the counts are right.
  perform pg_advisory_xact_lock(hashtextextended('feedback', 0));
  select count(*) filter (where f.user_id = auth.uid()), count(*) into v_mine, v_all
    from public.feedback f where f.created_at > now() - interval '1 day';
  if v_mine >= 20 then raise exception 'That''s a lot for one day. Please try again tomorrow.'; end if;
  insert into public.feedback (body) values (btrim(p_body));
  return v_mine < 5 and v_all < 50;
end $$;

-- How many messages the owner hasn't read. Zero for everyone else.
create or replace function public.new_feedback()
returns integer language sql stable security definer set search_path = '' as $$
  select case when public.is_site_admin() then (select count(*)::int from public.feedback f where f.seen_at is null) else 0 end;
$$;

create or replace function public.see_feedback()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.is_site_admin() then update public.feedback set seen_at = now() where seen_at is null; end if;
end $$;

revoke execute on function public.send_feedback(text), public.new_feedback(), public.see_feedback() from public, anon, authenticated;
grant execute on function public.send_feedback(text), public.new_feedback(), public.see_feedback() to authenticated;

notify pgrst, 'reload schema';
