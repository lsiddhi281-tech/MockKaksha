-- Run this in the Supabase SQL Editor if you see "permission denied for table attempts"
-- AND scripts/check-env.mjs says your keys are correct. It is safe to run more than once.
-- Newer Supabase projects do not give the server key access to new tables automatically.

grant usage on schema public to service_role;
grant all on public.attempts to service_role;
grant all on public.error_reports to service_role;
grant usage, select on all sequences in schema public to service_role;
