-- MACKARY FINANCE encrypted cloud vault
-- Run this once in the Supabase SQL Editor for the project.
-- The browser encrypts the complete backup before calling this database.
create table if not exists public.finance_vaults (
  user_id uuid primary key references auth.users(id) on delete cascade,
  encrypted_payload text not null,
  salt text not null,
  iv text not null,
  version bigint not null default 1 check (version > 0),
  updated_at timestamptz not null default now(),
  constraint finance_vault_payload_size check (length(encrypted_payload) <= 7000000)
);

alter table public.finance_vaults enable row level security;
revoke all on table public.finance_vaults from anon, authenticated;
grant select on table public.finance_vaults to authenticated;

drop policy if exists "Read own encrypted finance vault" on public.finance_vaults;
create policy "Read own encrypted finance vault"
  on public.finance_vaults for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.save_encrypted_finance_vault(
  p_encrypted_payload text,
  p_salt text,
  p_iv text,
  p_expected_version bigint
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_version bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if p_expected_version is null or p_expected_version < 0 then
    raise exception 'Invalid vault version';
  end if;

  if p_encrypted_payload is null
     or length(p_encrypted_payload) > 7000000
     or p_salt is null or length(p_salt) > 100
     or p_iv is null or length(p_iv) > 100 then
    raise exception 'Invalid encrypted vault';
  end if;

  if p_expected_version = 0 then
    insert into public.finance_vaults
      (user_id, encrypted_payload, salt, iv, version, updated_at)
    values
      (auth.uid(), p_encrypted_payload, p_salt, p_iv, 1, now())
    on conflict (user_id) do nothing
    returning version into saved_version;
  else
    update public.finance_vaults
       set encrypted_payload = p_encrypted_payload,
           salt = p_salt,
           iv = p_iv,
           version = public.finance_vaults.version + 1,
           updated_at = now()
     where user_id = auth.uid()
       and version = p_expected_version
    returning version into saved_version;
  end if;

  if saved_version is null then
    raise exception 'SYNC_CONFLICT';
  end if;

  return saved_version;
end;
$$;

revoke all on function public.save_encrypted_finance_vault(text, text, text, bigint) from public, anon;
grant execute on function public.save_encrypted_finance_vault(text, text, text, bigint) to authenticated;
