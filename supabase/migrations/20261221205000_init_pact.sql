-- ==============================================================================
-- Migration: Initialize Pact Tables, RLS Policies, Workspace Sync & Synk Bridge
-- Standalone & Synk-compatible (shares auth.users and public.profiles safely).
-- ==============================================================================

create extension if not exists "pgcrypto";

-- 1. SHARED PROFILES (Idempotent — matches Synk's profiles table)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  full_name text,
  avatar_url text,
  tagline text default 'Living intentionally',
  created_at timestamptz default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'pact_profiles_select_own'
  ) then
    create policy pact_profiles_select_own on public.profiles
      for select using (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'pact_profiles_insert_own'
  ) then
    create policy pact_profiles_insert_own on public.profiles
      for insert with check (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and policyname = 'pact_profiles_update_own'
  ) then
    create policy pact_profiles_update_own on public.profiles
      for update using (auth.uid() = id);
  end if;
end $$;

-- 2. PACT SETTINGS
create table if not exists public.pact_settings (
  user_id uuid references auth.users on delete cascade primary key,
  currency text not null default 'KES',
  net_monthly_income numeric(14, 2) not null default 0,
  payday_day int not null default 28 check (payday_day between 1 and 31),
  survival_threshold numeric(14, 2) not null default 2500,
  active_cycle text not null default '2026-12',
  synk_bridge_enabled boolean not null default false,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

alter table public.pact_settings enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'pact_settings' and policyname = 'pact_settings_all_own'
  ) then
    create policy pact_settings_all_own on public.pact_settings
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

-- 3. LEDGER TRANSACTIONS
create table if not exists public.pact_transactions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  cycle_key text not null,
  kind text not null check (kind in ('inflow', 'outflow')),
  title text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  classification text not null check (
    classification in (
      'income',
      'debt_draw',
      'essential',
      'upgrade',
      'shock',
      'family',
      'growth',
      'savings',
      'debt_repayment',
      'flex'
    )
  ),
  status text not null default 'paid' check (status in ('confirmed', 'paid', 'deferred', 'active_debt')),
  occurred_on date not null default current_date,
  notes text,
  created_at timestamptz default timezone('utc'::text, now()) not null
);

create index if not exists idx_pact_transactions_user_cycle
  on public.pact_transactions (user_id, cycle_key, occurred_on desc);

alter table public.pact_transactions enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'pact_transactions' and policyname = 'pact_transactions_all_own'
  ) then
    create policy pact_transactions_all_own on public.pact_transactions
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

-- 4. ZERO-BASED PAYDAY RESET PLANS & BUCKETS
create table if not exists public.pact_reset_plans (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  cycle_key text not null,
  title text not null,
  net_income numeric(14, 2) not null check (net_income >= 0),
  is_locked boolean not null default false,
  executed_at timestamptz,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  unique (user_id, cycle_key)
);

alter table public.pact_reset_plans enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'pact_reset_plans' and policyname = 'pact_reset_plans_all_own'
  ) then
    create policy pact_reset_plans_all_own on public.pact_reset_plans
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

create table if not exists public.pact_reset_buckets (
  id uuid default gen_random_uuid() primary key,
  plan_id uuid references public.pact_reset_plans(id) on delete cascade not null,
  user_id uuid references auth.users on delete cascade not null,
  priority_rank int not null check (priority_rank between 1 and 10),
  priority_label text not null,
  name text not null,
  budget_amount numeric(14, 2) not null check (budget_amount >= 0),
  details text,
  line_items jsonb not null default '[]'::jsonb,
  created_at timestamptz default timezone('utc'::text, now()) not null
);

alter table public.pact_reset_buckets enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'pact_reset_buckets' and policyname = 'pact_reset_buckets_all_own'
  ) then
    create policy pact_reset_buckets_all_own on public.pact_reset_buckets
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

-- 5. ACTIVE DEBT WIPEOUT TRACKER
create table if not exists public.pact_debts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  creditor text not null,
  principal numeric(14, 2) not null check (principal > 0),
  paid_amount numeric(14, 2) not null default 0 check (paid_amount >= 0),
  interest_terms text not null default '0% Interest',
  has_daily_fee boolean not null default false,
  due_label text not null,
  status text not null default 'active' check (status in ('active', 'cleared')),
  notes text,
  created_at timestamptz default timezone('utc'::text, now()) not null
);

alter table public.pact_debts enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'pact_debts' and policyname = 'pact_debts_all_own'
  ) then
    create policy pact_debts_all_own on public.pact_debts
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

-- 6. VISION BOARD & TIERED UPGRADES
create table if not exists public.pact_vision_items (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  title text not null,
  tier int not null default 2 check (tier between 1 and 4),
  category text not null default 'home',
  target_amount numeric(14, 2) not null check (target_amount >= 0),
  saved_amount numeric(14, 2) not null default 0 check (saved_amount >= 0),
  target_horizon text not null default '2027',
  status text not null default 'funding' check (status in ('dreaming', 'funding', 'locked', 'achieved', 'deferred')),
  rationale text,
  mood_tone text not null default 'emerald',
  image_url text,
  synk_wishlist_id uuid,
  created_at timestamptz default timezone('utc'::text, now()) not null
);

alter table public.pact_vision_items enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'pact_vision_items' and policyname = 'pact_vision_items_all_own'
  ) then
    create policy pact_vision_items_all_own on public.pact_vision_items
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

-- 7. DISCIPLINE PACTS
create table if not exists public.pact_rules (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  title text not null,
  description text,
  cadence text not null default 'monthly' check (cadence in ('daily', 'weekly', 'monthly', 'permanent')),
  streak_days int not null default 0 check (streak_days >= 0),
  status text not null default 'active' check (status in ('active', 'honored', 'breached')),
  created_at timestamptz default timezone('utc'::text, now()) not null
);

alter table public.pact_rules enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'pact_rules' and policyname = 'pact_rules_all_own'
  ) then
    create policy pact_rules_all_own on public.pact_rules
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

-- 8. FULL WORKSPACE SNAPSHOT SYNC (Atomic bidirectional cloud sync)
create table if not exists public.pact_workspaces (
  user_id uuid references auth.users on delete cascade primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

alter table public.pact_workspaces enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'pact_workspaces' and policyname = 'pact_workspaces_all_own'
  ) then
    create policy pact_workspaces_all_own on public.pact_workspaces
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

-- 9. OPTIONAL SYNK WISHLIST BRIDGE (Safe when Synk is not installed)
create or replace function public.get_synk_wishlist_bridge()
returns table (
  id uuid,
  title text,
  target_amount numeric,
  current_amount numeric,
  is_purchased boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if to_regclass('public.wishlist_items') is null then
    return;
  end if;

  return query execute
    'select w.id, w.title, coalesce(w.target_amount, 0), coalesce(w.current_amount, 0), coalesce(w.is_purchased, false)
     from public.wishlist_items w
     where w.user_id = auth.uid()
     order by w.created_at desc
     limit 25';
end;
$$;
