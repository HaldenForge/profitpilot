-- Secure server-side storage for Google Search Console OAuth.
-- Browser roles cannot read connection metadata, OAuth state, or Vault secrets.
-- Edge Functions use the service_role key and derive user IDs from verified JWTs.

create table if not exists public.google_search_console_oauth_states (
  state_hash text primary key
    check (state_hash ~ '^[a-f0-9]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  redirect_key text not null default 'app'
    check (redirect_key = 'app'),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);

create index if not exists google_search_console_oauth_states_expiry_idx
  on public.google_search_console_oauth_states (expires_at);

create table if not exists public.google_search_console_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  vault_secret_id uuid not null,
  properties jsonb not null default '[]'::jsonb
    check (jsonb_typeof(properties) = 'array'),
  granted_scopes text[] not null default '{}',
  status text not null default 'connected'
    check (status in ('connected', 'reauthorization_required', 'error')),
  last_error_code text,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_successful_sync_at timestamptz
);

create index if not exists google_search_console_connections_user_idx
  on public.google_search_console_connections (user_id);

alter table public.google_search_console_oauth_states enable row level security;
alter table public.google_search_console_oauth_states force row level security;
alter table public.google_search_console_connections enable row level security;
alter table public.google_search_console_connections force row level security;

-- No browser role receives direct table access. Privileged access is through
-- narrowly scoped RPCs granted only to service_role.
revoke all on table public.google_search_console_oauth_states
  from public, anon, authenticated;
revoke all on table public.google_search_console_connections
  from public, anon, authenticated;

grant select, insert, update, delete
  on table public.google_search_console_oauth_states
  to service_role;
grant select, insert, update, delete
  on table public.google_search_console_connections
  to service_role;

create or replace function public.google_search_console_create_oauth_state(
  p_user_id uuid,
  p_state_hash text,
  p_expires_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null
    or p_state_hash is null
    or p_state_hash !~ '^[a-f0-9]{64}$'
    or p_expires_at is null
    or p_expires_at <= pg_catalog.now()
    or p_expires_at > pg_catalog.now() + interval '10 minutes'
  then
    raise exception 'Invalid OAuth state parameters';
  end if;

  insert into public.google_search_console_oauth_states (
    state_hash, user_id, expires_at
  )
  values (p_state_hash, p_user_id, p_expires_at);
end;
$$;

create or replace function public.google_search_console_consume_oauth_state(
  p_state_hash text
)
returns table (initiating_user_id uuid, redirect_key text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_state_hash is null or p_state_hash !~ '^[a-f0-9]{64}$' then
    return;
  end if;

  return query
  update public.google_search_console_oauth_states s
  set consumed_at = pg_catalog.now()
  where s.state_hash = p_state_hash
    and s.consumed_at is null
    and s.expires_at > pg_catalog.now()
  returning s.user_id, s.redirect_key;
end;
$$;

create or replace function public.google_search_console_store_credentials(
  p_user_id uuid,
  p_token_payload jsonb,
  p_granted_scopes text[],
  p_properties jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new_secret_id uuid;
  v_old_secret_id uuid;
  v_connection_id uuid;
begin
  if p_user_id is null
    or p_token_payload is null
    or pg_catalog.jsonb_typeof(p_token_payload) <> 'object'
    or not (p_token_payload ? 'refresh_token')
    or pg_catalog.coalesce(p_token_payload ->> 'refresh_token', '') = ''
    or p_properties is null
    or pg_catalog.jsonb_typeof(p_properties) <> 'array'
  then
    raise exception 'Invalid Google connection credentials';
  end if;

  select c.vault_secret_id
  into v_old_secret_id
  from public.google_search_console_connections c
  where c.user_id = p_user_id
  for update;

  v_new_secret_id := vault.create_secret(
    p_token_payload::text,
    'gsc-' || p_user_id::text || '-' || pg_catalog.gen_random_uuid()::text,
    'ProfitPilot Google Search Console OAuth tokens'
  );

  insert into public.google_search_console_connections (
    user_id,
    vault_secret_id,
    properties,
    granted_scopes,
    status,
    last_error_code,
    connected_at,
    updated_at
  )
  values (
    p_user_id,
    v_new_secret_id,
    p_properties,
    pg_catalog.coalesce(p_granted_scopes, '{}'::text[]),
    'connected',
    null,
    pg_catalog.now(),
    pg_catalog.now()
  )
  on conflict (user_id) do update
  set vault_secret_id = excluded.vault_secret_id,
      properties = excluded.properties,
      granted_scopes = excluded.granted_scopes,
      status = 'connected',
      last_error_code = null,
      connected_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  returning id into v_connection_id;

  if v_old_secret_id is not null then
    delete from vault.secrets where id = v_old_secret_id;
  end if;

  return v_connection_id;
end;
$$;

create or replace function public.google_search_console_get_credentials(
  p_user_id uuid
)
returns text
language sql
security definer
set search_path = ''
as $$
  select ds.decrypted_secret
  from public.google_search_console_connections c
  join vault.decrypted_secrets ds
    on ds.id = c.vault_secret_id
  where c.user_id = p_user_id
    and c.status = 'connected'
  limit 1;
$$;

create or replace function public.google_search_console_delete_connection(
  p_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret_id uuid;
begin
  delete from public.google_search_console_connections c
  where c.user_id = p_user_id
  returning c.vault_secret_id into v_secret_id;

  if v_secret_id is not null then
    delete from vault.secrets where id = v_secret_id;
  end if;

  delete from public.google_search_console_oauth_states s
  where s.user_id = p_user_id;
end;
$$;

-- Restrict every privileged function to server-side service_role callers.
revoke all on function public.google_search_console_create_oauth_state(uuid, text, timestamptz)
  from public, anon, authenticated;
revoke all on function public.google_search_console_consume_oauth_state(text)
  from public, anon, authenticated;
revoke all on function public.google_search_console_store_credentials(uuid, jsonb, text[], jsonb)
  from public, anon, authenticated;
revoke all on function public.google_search_console_get_credentials(uuid)
  from public, anon, authenticated;
revoke all on function public.google_search_console_delete_connection(uuid)
  from public, anon, authenticated;

grant execute on function public.google_search_console_create_oauth_state(uuid, text, timestamptz)
  to service_role;
grant execute on function public.google_search_console_consume_oauth_state(text)
  to service_role;
grant execute on function public.google_search_console_store_credentials(uuid, jsonb, text[], jsonb)
  to service_role;
grant execute on function public.google_search_console_get_credentials(uuid)
  to service_role;
grant execute on function public.google_search_console_delete_connection(uuid)
  to service_role;
