-- MockKaksha database setup.
-- Run this ONCE: Supabase dashboard -> SQL Editor -> New query -> paste everything -> Run.

create table if not exists public.attempts (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('mock', 'practice')),
  title text not null,
  branch text not null check (branch in ('CS', 'DA')),
  blueprint_id text,
  seed bigint not null,
  question_ids text[] not null,
  paper jsonb not null,                 -- a full copy of the questions, so old results never change
  duration_minutes int not null check (duration_minutes > 0),
  started_at timestamptz not null,
  ends_at timestamptz not null,         -- decided by the server when the test starts
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  state jsonb,                          -- the student's saved progress
  result jsonb,
  score_marks numeric,
  score_max numeric,
  submitted_at timestamptz
);

create index if not exists attempts_user_started on public.attempts (user_id, started_at desc);

create table if not exists public.error_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  attempt_id uuid,
  question_id text not null,
  message text not null check (char_length(message) between 1 and 1000),
  created_at timestamptz not null default now()
);

-- Lock the tables. With row level security on and no policies, the public key (used in the
-- browser) can read and write nothing. Only our server, using the secret key, can touch them,
-- and it always checks who is logged in first.
alter table public.attempts enable row level security;
alter table public.error_reports enable row level security;
revoke all on public.attempts from anon, authenticated;
revoke all on public.error_reports from anon, authenticated;

-- Give the server key (service_role) explicit access. Newer Supabase projects do not do this
-- automatically for tables you create yourself.
grant usage on schema public to service_role;
grant all on public.attempts to service_role;
grant all on public.error_reports to service_role;
grant usage, select on all sequences in schema public to service_role;
