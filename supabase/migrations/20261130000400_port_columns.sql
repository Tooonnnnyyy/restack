-- [INPUT]: depends on academic_tasks and activity_sessions from 20261130000100_pulse_core.sql
-- [OUTPUT]: adds the task category and boost-session category/duration the ported PULSE screens write
-- [POS]: fourth migration of supabase/; mirrors AcademicTask.category and ActivitySession.category/duration_minutes
-- [PROTOCOL]: Update this header on change, then check CLAUDE.md
alter table public.academic_tasks add column category text;
alter table public.activity_sessions add column category text, add column duration_minutes integer;
