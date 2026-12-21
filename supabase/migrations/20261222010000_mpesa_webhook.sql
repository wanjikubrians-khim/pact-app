-- ==============================================================================
-- Migration: Personal M-Pesa SMS Automation Webhook Tokens & Safe Ingest RPC
-- Allows iPhone Shortcuts and Android SMS Forwarders to auto-log M-Pesa SMS
-- without exposing any Supabase service-role key.
-- ==============================================================================

create table if not exists public.pact_webhook_tokens (
  user_id uuid references auth.users on delete cascade primary key,
  token text unique not null,
  created_at timestamptz default timezone('utc'::text, now()) not null
);

alter table public.pact_webhook_tokens enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'pact_webhook_tokens' and policyname = 'pact_webhook_tokens_own'
  ) then
    create policy pact_webhook_tokens_own on public.pact_webhook_tokens
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

create or replace function public.ingest_mpesa_sms(
  p_token text,
  p_tx jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_payload jsonb;
  v_txs jsonb;
  v_ref text;
  v_exists boolean;
begin
  select user_id into v_user_id
  from public.pact_webhook_tokens
  where token = p_token;

  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;

  select payload into v_payload
  from public.pact_workspaces
  where user_id = v_user_id;

  if v_payload is null then
    v_payload := '{}'::jsonb;
  end if;

  v_txs := coalesce(v_payload->'transactions', '[]'::jsonb);
  v_ref := coalesce(p_tx->>'reference', '');

  -- Deduplicate if the same M-Pesa reference was already ingested
  if v_ref <> '' then
    select exists (
      select 1
      from jsonb_array_elements(v_txs) elem
      where coalesce(elem->>'notes', '') ilike ('%' || v_ref || '%')
    ) into v_exists;

    if v_exists then
      return jsonb_build_object('ok', true, 'duplicate', true);
    end if;
  end if;

  v_txs := jsonb_build_array(p_tx - 'reference') || v_txs;
  v_payload := jsonb_set(v_payload, '{transactions}', v_txs, true);

  insert into public.pact_workspaces (user_id, payload, updated_at)
  values (v_user_id, v_payload, timezone('utc'::text, now()))
  on conflict (user_id)
  do update set payload = excluded.payload, updated_at = excluded.updated_at;

  return jsonb_build_object('ok', true, 'duplicate', false);
end;
$$;

grant execute on function public.ingest_mpesa_sms(text, jsonb) to anon, authenticated;
