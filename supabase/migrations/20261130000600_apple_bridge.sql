-- [INPUT]: depends on health_samples and calendar_connections from 20261130000100_pulse_core.sql
-- [OUTPUT]: allows the exercise_minutes metric and the "apple" calendar provider (Apple bridge Shortcut)
-- [POS]: sixth migration of supabase/; mirrors HealthMetric and CalendarConnection.provider in web/src/data/types.ts
-- [PROTOCOL]: Update this header on change, then check CLAUDE.md
alter table public.health_samples drop constraint if exists health_samples_metric_check;
alter table public.health_samples add constraint health_samples_metric_check check (metric in
  ('heart_rate', 'resting_heart_rate', 'hrv_sdnn', 'sleep_minutes', 'steps', 'active_energy', 'respiratory_rate', 'exercise_minutes'));
alter table public.calendar_connections drop constraint if exists calendar_connections_provider_check;
alter table public.calendar_connections add constraint calendar_connections_provider_check check (provider in ('google', 'ics', 'apple'));
