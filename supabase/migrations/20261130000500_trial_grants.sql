-- [INPUT]: depends on pulse_start_trial() from 20261130000200_entitlements.sql
-- [OUTPUT]: provides trial_grants (one row per account that ever started a trial) and a pulse_start_trial that checks it
-- [POS]: fifth migration of supabase/. Closes the delete-and-recreate loophole: user_profiles rows are owner-deletable,
--        so trial history lives in a table with RLS on and no client policies; only the SECURITY DEFINER function writes it.
-- [PROTOCOL]: Update this header on change, then check CLAUDE.md

create table public.trial_grants (
  user_id uuid primary key references auth.users (id) on delete cascade,
  granted_at timestamptz not null default now()
);
alter table public.trial_grants enable row level security;
revoke all on public.trial_grants from anon, authenticated;

insert into public.trial_grants (user_id, granted_at)
  select user_id, coalesce(pro_since, now()) from public.user_profiles where trial_used
  on conflict do nothing;

create or replace function public.pulse_start_trial()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_row public.user_profiles;
begin
  if v_user is null then raise exception 'not signed in'; end if;
  insert into public.trial_grants (user_id) values (v_user) on conflict do nothing;
  if not found then
    raise exception 'trial already used' using errcode = 'P0001';
  end if;
  update public.user_profiles
     set plan = 'pro', pro_since = now(), pro_until = now() + interval '14 days', trial_used = true
   where user_id = v_user
   returning * into v_row;
  if v_row.id is null then
    raise exception 'create your profile first' using errcode = 'P0001';
  end if;
  return jsonb_build_object('plan', v_row.plan, 'pro_until', v_row.pro_until);
end $$;
revoke all on function public.pulse_start_trial() from public, anon;
grant execute on function public.pulse_start_trial() to authenticated;
