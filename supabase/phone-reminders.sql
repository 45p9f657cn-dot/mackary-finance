-- MACKARY FINANCE phone reminders for Supabase
-- Run this in Supabase Dashboard > SQL Editor after deploying the reminders Edge Function.
-- The function uses the project's server-side SUPABASE_SERVICE_ROLE_KEY secret only.

create table if not exists public.phone_reminder_devices (
  token_hash text primary key check (length(token_hash) = 64),
  subscription jsonb not null,
  reminder_plan jsonb not null,
  updated_at timestamptz not null default now(),
  constraint phone_reminder_plan_is_array check (jsonb_typeof(reminder_plan) = 'array')
);

create table if not exists public.phone_reminder_sent (
  token_hash text not null references public.phone_reminder_devices(token_hash) on delete cascade,
  reminder_id text not null,
  remind_on date not null,
  sent_at timestamptz not null default now(),
  primary key (token_hash, reminder_id, remind_on)
);

create index if not exists phone_reminder_sent_at_idx
  on public.phone_reminder_sent (sent_at);

alter table public.phone_reminder_devices enable row level security;
alter table public.phone_reminder_sent enable row level security;
revoke all on table public.phone_reminder_devices, public.phone_reminder_sent from anon, authenticated;

-- Enable the scheduler and outbound HTTP extension. If these are already enabled, this is harmless.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- Generate the internal cron secret once and keep it in Supabase Vault.
-- To display it for copying into Edge Function Secrets, run the SELECT in the setup guide.
select vault.create_secret(
  translate(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  'mackary_reminder_cron_secret'
)
where not exists (
  select 1 from vault.secrets where name = 'mackary_reminder_cron_secret'
);
