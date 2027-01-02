-- Lets people save their Ramadan settings (district, training time, water) with their diet.
-- Run after coach_diet_plans.sql, and before publishing Ramadan mode. Safe to run more than once.

alter table public.diet_data drop constraint if exists diet_data_key_check;
alter table public.diet_data add constraint diet_data_key_check
  check (key ~ '^(profile|plan|weeks|ramadan|swaps:[0-9]{1,3}|day:[0-9]{1,3}:[1-7])$');
