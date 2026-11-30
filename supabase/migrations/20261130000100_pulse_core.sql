-- [INPUT]: depends on Supabase auth.users and the pgcrypto extension (schema "extensions")
-- [OUTPUT]: provides every PULSE table, per-user row-level security, updated_date triggers and device-token RPCs
-- [POS]: first migration of supabase/. web/src/data/types.ts mirrors these columns one-to-one.
-- [PROTOCOL]: Update this header on change, then check CLAUDE.md

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- helpers ---
create or replace function public.pulse_touch_updated_date()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_date := now();
  return new;
end $$;

-- Every user-owned table gets: id, user_id (defaults to the caller), created_date, updated_date,
-- RLS that limits all access to the owner, and the updated_date trigger.
create or replace function public.pulse_own_table(p_table text)
returns void language plpgsql set search_path = '' as $$
begin
  execute format('alter table public.%I enable row level security', p_table);
  execute format('create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', p_table || '_owner', p_table);
  execute format('create trigger %I before update on public.%I for each row execute function public.pulse_touch_updated_date()', p_table || '_touch', p_table);
  execute format('create index %I on public.%I (user_id, created_date desc)', p_table || '_user_created', p_table);
end $$;

-- ------------------------------------------------------------------ profile ---
create table public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  display_name text,
  university text,
  program text,
  year_of_study text,
  chronotype text not null default 'neutral' check (chronotype in ('morning_lark', 'neutral', 'night_owl')),
  baseline_energy numeric not null default 6 check (baseline_energy between 1 and 10),
  wake_time text not null default '07:30',
  sleep_time text not null default '23:30',
  morning_energy numeric check (morning_energy between 1 and 5),
  afternoon_energy numeric check (afternoon_energy between 1 and 5),
  evening_energy numeric check (evening_energy between 1 and 5),
  study_periods text[] not null default '{}',
  scheduling_mode text,
  reminder_morning boolean not null default true,
  reminder_midday boolean not null default true,
  reminder_afternoon boolean not null default true,
  reminder_evening boolean not null default true,
  demo_calendar_connected boolean,
  is_demo boolean not null default false,
  timezone text,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_since timestamptz
);
select public.pulse_own_table('user_profiles');

-- ----------------------------------------------------------------- calendar ---
create table public.calendar_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  provider text not null check (provider in ('google', 'ics')),
  label text not null,
  ics_url text,
  last_synced_at timestamptz,
  last_error text,
  enabled boolean not null default true
);
select public.pulse_own_table('calendar_connections');

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  title text not null,
  event_type text not null default 'personal',
  location text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  source text,
  notes text,
  all_day boolean not null default false,
  external_id text,
  connection_id uuid references public.calendar_connections (id) on delete cascade,
  task_id uuid,
  check (end_time >= start_time)
);
select public.pulse_own_table('calendar_events');
create index calendar_events_user_start on public.calendar_events (user_id, start_time);
create unique index calendar_events_external on public.calendar_events (user_id, source, external_id) where external_id is not null;

-- -------------------------------------------------------------------- tasks ---
create table public.academic_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  title text not null,
  course text,
  course_name text,
  assessment_type text,
  description text,
  cognitive_demand text not null default 'medium' check (cognitive_demand in ('low', 'medium', 'high')),
  duration_minutes integer not null default 30 check (duration_minutes > 0),
  deadline timestamptz,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  parent_task_id uuid references public.academic_tasks (id) on delete cascade,
  ai_assisted boolean not null default false,
  started_at timestamptz,
  completed_at timestamptz,
  scheduled_start timestamptz,
  scheduled_end timestamptz
);
select public.pulse_own_table('academic_tasks');
create index academic_tasks_user_deadline on public.academic_tasks (user_id, deadline);

alter table public.calendar_events
  add constraint calendar_events_task_fk foreign key (task_id) references public.academic_tasks (id) on delete set null;

-- ------------------------------------------------------------------- energy ---
create table public.energy_check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  energy_rating numeric check (energy_rating between 1 and 5),
  focus_rating numeric check (focus_rating between 1 and 5),
  energy_level numeric check (energy_level between 1 and 10),
  reason text,
  recorded_at timestamptz not null default now(),
  source text
);
select public.pulse_own_table('energy_check_ins');
create index energy_check_ins_user_recorded on public.energy_check_ins (user_id, recorded_at desc);

create table public.energy_predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  hour integer not null check (hour between 0 and 24),
  predicted_energy numeric not null,
  prediction_date date not null,
  confidence numeric,
  source text
);
select public.pulse_own_table('energy_predictions');
create index energy_predictions_user_date on public.energy_predictions (user_id, prediction_date);

create table public.task_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  task_id uuid references public.academic_tasks (id) on delete set null,
  task_title text,
  course text,
  completed boolean,
  estimated_minutes integer,
  minutes_spent integer,
  energy_before numeric,
  energy_after numeric,
  focus_before numeric,
  focus_after numeric,
  focus_rating numeric,
  difficulty_rating numeric,
  difficulty_felt text check (difficulty_felt in ('easier', 'as_expected', 'harder')),
  notes text,
  recorded_at timestamptz not null default now()
);
select public.pulse_own_table('task_feedback');

create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  task_id uuid references public.academic_tasks (id) on delete set null,
  task_title text,
  match_score numeric,
  recommended_at timestamptz not null default now(),
  available_minutes integer,
  task_duration_minutes integer,
  energy_level numeric,
  explanation text
);
select public.pulse_own_table('recommendations');

-- ---------------------------------------------------------------- companion ---
create table public.companion_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  title text,
  last_message_at timestamptz,
  message_count integer not null default 0
);
select public.pulse_own_table('companion_conversations');

create table public.companion_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  conversation_id uuid not null references public.companion_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  kind text not null default 'text' check (kind in ('text', 'task_draft', 'checkin_draft')),
  payload_json text
);
select public.pulse_own_table('companion_messages');
create index companion_messages_conversation on public.companion_messages (conversation_id, created_date);

-- -------------------------------------------------------------------- boost ---
create table public.energy_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  activity_id text,
  activity_name text not null,
  minutes integer,
  is_custom boolean not null default true,
  description text
);
select public.pulse_own_table('energy_activities');

create table public.activity_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  activity_id text,
  activity_name text,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  minutes_elapsed integer,
  energy_before numeric,
  energy_after numeric,
  focus_before numeric,
  focus_after numeric,
  status text
);
select public.pulse_own_table('activity_sessions');

-- ------------------------------------------------------------- gamification ---
-- Facts only. Levels, streaks and achievements are derived in web/src/features/gamification.
create table public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  action text not null,
  source_id text,
  xp integer not null check (xp >= 0),
  note text,
  minutes integer,
  day date not null default current_date,
  day_window text
);
select public.pulse_own_table('xp_events');
create unique index xp_events_once on public.xp_events (user_id, action, source_id) where source_id is not null;

create table public.rest_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  day date not null,
  unique (user_id, day)
);
select public.pulse_own_table('rest_days');

-- ------------------------------------------------------------------- health ---
create table public.health_samples (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  metric text not null check (metric in ('heart_rate', 'resting_heart_rate', 'hrv_sdnn', 'sleep_minutes', 'steps', 'active_energy', 'respiratory_rate')),
  value numeric not null,
  unit text not null,
  start_at timestamptz not null,
  end_at timestamptz,
  source text not null,
  device text,
  unique (user_id, metric, start_at, source)
);
select public.pulse_own_table('health_samples');
create index health_samples_user_metric_start on public.health_samples (user_id, metric, start_at desc);

-- ------------------------------------------------------------ device tokens ---
-- A device token lets something outside the browser act for one user with one scope:
-- the iOS Shortcut / companion app writes health samples, a calendar app reads the PULSE feed.
-- The raw token is shown once; only its SHA-256 lives in device_token_secrets, which has no client policy.
create table public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  label text not null,
  scope text not null check (scope in ('health:write', 'calendar:read')),
  token_prefix text not null,
  last_used_at timestamptz,
  revoked_at timestamptz
);
alter table public.device_tokens enable row level security;
create policy device_tokens_read on public.device_tokens for select to authenticated using ((select auth.uid()) = user_id);
create policy device_tokens_revoke on public.device_tokens for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy device_tokens_delete on public.device_tokens for delete to authenticated using ((select auth.uid()) = user_id);
create trigger device_tokens_touch before update on public.device_tokens for each row execute function public.pulse_touch_updated_date();

create table public.device_token_secrets (
  token_id uuid primary key references public.device_tokens (id) on delete cascade,
  token_hash text not null unique
);
alter table public.device_token_secrets enable row level security;
revoke all on public.device_token_secrets from anon, authenticated;

create or replace function public.pulse_create_device_token(p_label text, p_scope text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_raw text;
  v_id uuid;
begin
  if v_user is null then raise exception 'not signed in'; end if;
  if p_scope not in ('health:write', 'calendar:read') then raise exception 'unknown scope %', p_scope; end if;
  v_raw := 'pls_' || encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.device_tokens (user_id, label, scope, token_prefix)
    values (v_user, left(coalesce(nullif(trim(p_label), ''), 'Device'), 60), p_scope, left(v_raw, 10))
    returning id into v_id;
  insert into public.device_token_secrets (token_id, token_hash)
    values (v_id, encode(extensions.digest(v_raw, 'sha256'), 'hex'));
  return jsonb_build_object('id', v_id, 'token', v_raw, 'scope', p_scope);
end $$;
revoke all on function public.pulse_create_device_token(text, text) from public, anon;
grant execute on function public.pulse_create_device_token(text, text) to authenticated;

-- Helper functions are internal; nobody calls them through the API.
revoke all on function public.pulse_own_table(text) from public, anon, authenticated;
