-- [INPUT]: depends on public.user_profiles from 20261130000100_pulse_core.sql
-- [OUTPUT]: provides entitlement protection (plan, pro_since, pro_until, trial_used are server-written only) and pulse_start_trial()
-- [POS]: second migration of supabase/. Closes the self-upgrade hole: the owner RLS policy lets a student update their own
--        profile, so a trigger keeps the entitlement columns unchanged unless a privileged role writes them
--        (a SECURITY DEFINER function owned by postgres, or the service role used by a future payment webhook).
-- [PROTOCOL]: Update this header on change, then check CLAUDE.md

alter table public.user_profiles
  add column pro_until timestamptz,
  add column trial_used boolean not null default false;

create or replace function public.pulse_guard_entitlements()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.plan := 'free';
    new.pro_since := null;
    new.pro_until := null;
    new.trial_used := false;
  else
    new.plan := old.plan;
    new.pro_since := old.pro_since;
    new.pro_until := old.pro_until;
    new.trial_used := old.trial_used;
  end if;
  return new;
end $$;

create trigger user_profiles_entitlements
  before insert or update on public.user_profiles
  for each row execute function public.pulse_guard_entitlements();

-- One free 14-day Pro trial per student. Payment (later) sets plan through the service role.
create or replace function public.pulse_start_trial()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_row public.user_profiles;
begin
  if v_user is null then raise exception 'not signed in'; end if;
  update public.user_profiles
     set plan = 'pro', pro_since = now(), pro_until = now() + interval '14 days', trial_used = true
   where user_id = v_user and not trial_used
   returning * into v_row;
  if v_row.id is null then
    raise exception 'trial already used' using errcode = 'P0001';
  end if;
  return jsonb_build_object('plan', v_row.plan, 'pro_until', v_row.pro_until);
end $$;
revoke all on function public.pulse_start_trial() from public, anon;
grant execute on function public.pulse_start_trial() to authenticated;
