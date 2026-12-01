# supabase/
> L2 | Parent: ../CLAUDE.md

Cloud mode of PULSE. Every user table carries user_id (default auth.uid()), created_date, updated_date and one owner
policy, created by public.pulse_own_table(). web/src/data/types.ts mirrors the columns one-to-one.

Member list
config.jsonc: local stack config (project id "pulse", anonymous sign-ins on, studio/storage/analytics off to fit 4 GB Docker)
migrations/20261130000100_pulse_core.sql: all PULSE tables, owner RLS, device tokens (hash-only secrets table, pulse_create_device_token)
migrations/20261130000200_entitlements.sql: plan columns are server-written only (trigger), pulse_start_trial()
migrations/20261130000300_breathe.sql: breathing_sessions, saved_resources (DP Breath hub)
migrations/20261130000400_port_columns.sql: task category, boost session category and duration
migrations/20261130000500_trial_grants.sql: trial history the user cannot delete; pulse_start_trial checks it

[PROTOCOL]: Update this header on change, then check CLAUDE.md
