-- [INPUT]: depends on public.pulse_own_table() from 20261130000100_pulse_core.sql
-- [OUTPUT]: provides breathing_sessions and saved_resources (the DP Breath self-care hub inside PULSE)
-- [POS]: third migration of supabase/. Mirrors BreathingSession and SavedResource in web/src/data/types.ts.
-- [PROTOCOL]: Update this header on change, then check CLAUDE.md

create table public.breathing_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  technique text not null check (technique in ('box', 'four_seven_eight', 'physiological_sigh', 'coherent')),
  cycles integer not null check (cycles >= 0),
  seconds integer not null check (seconds >= 0),
  mood_before numeric check (mood_before between 1 and 5),
  mood_after numeric check (mood_after between 1 and 5),
  heart_rate_before numeric,
  heart_rate_after numeric,
  recorded_at timestamptz not null default now()
);
select public.pulse_own_table('breathing_sessions');

create table public.saved_resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  resource_id text not null,
  note text,
  saved_at timestamptz not null default now(),
  unique (user_id, resource_id)
);
select public.pulse_own_table('saved_resources');
