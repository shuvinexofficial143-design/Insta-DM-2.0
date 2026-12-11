-- Reconstructed baseline schema prior to 20260919_fast_dm_runtime.sql.
-- Defines core Auto Replys tables, constraints, triggers, RLS policies,
-- runtime cache helpers, storage buckets, and initial plan catalog rows.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists supabase_vault;
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.set_autoreply_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- User profiles synchronized on login/activity; admin allowlists are stored separately.
create table if not exists public.autoreply_profiles (
  user_id text primary key,
  email text,
  display_name text,
  avatar_url text,
  role text not null default 'user',
  last_login_at timestamptz,
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger autoreply_profiles_updated_at
  before update on public.autoreply_profiles
  for each row execute function public.set_autoreply_updated_at();

alter table public.autoreply_profiles enable row level security;
revoke all on public.autoreply_profiles from public, anon, authenticated;
grant select, insert, update on public.autoreply_profiles to authenticated;
grant all on public.autoreply_profiles to service_role;

create policy autoreply_profiles_owner_read on public.autoreply_profiles
  for select to authenticated using (user_id = (select auth.uid())::text);
create policy autoreply_profiles_owner_insert on public.autoreply_profiles
  for insert to authenticated with check (user_id = (select auth.uid())::text);
create policy autoreply_profiles_owner_update on public.autoreply_profiles
  for update to authenticated
  using (user_id = (select auth.uid())::text)
  with check (user_id = (select auth.uid())::text);

-- Authoritative plan catalog & quota limits.
create table if not exists public.autoreply_plans (
  id text primary key,
  name text not null,
  price_inr integer not null check (price_inr >= 0),
  total_messages integer not null check (total_messages >= 0),
  ai_replies integer not null check (ai_replies >= 0),
  instagram_accounts integer not null check (instagram_accounts >= 1),
  automations_limit integer check (automations_limit is null or automations_limit >= 0),
  billing_days integer not null default 30 check (billing_days between 1 and 366),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger autoreply_plans_updated_at
  before update on public.autoreply_plans
  for each row execute function public.set_autoreply_updated_at();

alter table public.autoreply_plans enable row level security;
revoke all on public.autoreply_plans from public, anon, authenticated;
grant select on public.autoreply_plans to anon, authenticated;
grant all on public.autoreply_plans to service_role;

create policy autoreply_plans_public_read on public.autoreply_plans
  for select to anon, authenticated using (true);

insert into public.autoreply_plans (
  id, name, price_inr, total_messages, ai_replies, instagram_accounts, automations_limit, billing_days, is_active, sort_order
) values
  ('free', 'Free', 0, 1500, 1000, 1, 5, 30, true, 0),
  ('starter', 'Starter', 299, 10000, 5000, 1, 15, 30, true, 1),
  ('pro', 'Pro', 599, 25000, 15000, 3, null, 30, true, 2),
  ('business', 'Business', 1299, 100000, 50000, 10, null, 30, true, 3)
on conflict (id) do nothing;

-- Server-only Instagram credentials keyed by workspace_id.
create table if not exists public.autoreply_instagram_tokens (
  user_id text primary key,
  account jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger autoreply_instagram_tokens_updated_at
  before update on public.autoreply_instagram_tokens
  for each row execute function public.set_autoreply_updated_at();

alter table public.autoreply_instagram_tokens enable row level security;
revoke all on public.autoreply_instagram_tokens from public, anon, authenticated;
grant all on public.autoreply_instagram_tokens to service_role;

-- Hot active automation projection for fast webhook runtime context.
create table if not exists public.autoreply_active_automations (
  user_id text primary key,
  automation_id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create trigger autoreply_active_automations_updated_at
  before update on public.autoreply_active_automations
  for each row execute function public.set_autoreply_updated_at();

alter table public.autoreply_active_automations enable row level security;
revoke all on public.autoreply_active_automations from public, anon, authenticated;
grant all on public.autoreply_active_automations to service_role;

-- Generic workspace document ledger (contacts, inbox_messages, automations, catalogs, etc.).
create table if not exists public.autoreply_documents (
  user_id text not null,
  collection text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, collection, id)
);
create index if not exists autoreply_documents_user_collection_updated_idx
  on public.autoreply_documents (user_id, collection, updated_at desc);
create trigger autoreply_documents_updated_at
  before update on public.autoreply_documents
  for each row execute function public.set_autoreply_updated_at();

alter table public.autoreply_documents enable row level security;
revoke all on public.autoreply_documents from public, anon, authenticated;
grant select, insert, update, delete on public.autoreply_documents to authenticated;
grant all on public.autoreply_documents to service_role;

create policy autoreply_documents_owner_read on public.autoreply_documents
  for select to authenticated using (user_id = (select auth.uid())::text);
create policy autoreply_documents_owner_insert on public.autoreply_documents
  for insert to authenticated with check (user_id = (select auth.uid())::text);
create policy autoreply_documents_owner_update on public.autoreply_documents
  for update to authenticated
  using (user_id = (select auth.uid())::text)
  with check (user_id = (select auth.uid())::text);
create policy autoreply_documents_owner_delete on public.autoreply_documents
  for delete to authenticated using (user_id = (select auth.uid())::text);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'autoreply_documents'
     ) then
    alter publication supabase_realtime add table public.autoreply_documents;
  end if;
end $$;

-- Sync helper & trigger maintaining autoreply_active_automations from autoreply_documents.
create or replace function public.autoreply_refresh_active_automation(p_user_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_automation_id text;
  v_data jsonb;
begin
  if nullif(p_user_id, '') is null then
    return;
  end if;

  select d.id, d.data || jsonb_build_object('id', d.id)
  into v_automation_id, v_data
  from public.autoreply_documents d
  where d.user_id = p_user_id
    and d.collection = 'automations'
    and d.data->>'status' = 'active'
  order by (d.data->>'trigger_type' = 'dm_ai_conversation') desc, d.updated_at desc, d.id asc
  limit 1;

  if found then
    insert into public.autoreply_active_automations (user_id, automation_id, data, updated_at)
    values (p_user_id, v_automation_id, v_data, now())
    on conflict (user_id) do update
      set automation_id = excluded.automation_id,
          data = excluded.data,
          updated_at = now();
  else
    delete from public.autoreply_active_automations where user_id = p_user_id;
  end if;
end;
$$;
revoke all on function public.autoreply_refresh_active_automation(text) from public, anon, authenticated;
grant execute on function public.autoreply_refresh_active_automation(text) to service_role;

create or replace function public.autoreply_automation_cache_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.collection = 'automations' then
      perform public.autoreply_refresh_active_automation(old.user_id);
    end if;
    return old;
  end if;

  if new.collection = 'automations' then
    perform public.autoreply_refresh_active_automation(new.user_id);
  end if;

  if tg_op = 'UPDATE' and old.collection = 'automations' and old.user_id is distinct from new.user_id then
    perform public.autoreply_refresh_active_automation(old.user_id);
  end if;

  return new;
end;
$$;
revoke all on function public.autoreply_automation_cache_trigger() from public, anon, authenticated;
grant execute on function public.autoreply_automation_cache_trigger() to service_role;

create trigger autoreply_documents_automation_cache_trg
  after insert or update or delete on public.autoreply_documents
  for each row execute function public.autoreply_automation_cache_trigger();

-- Owner-scoped monthly delivery counters.
create table if not exists public.autoreply_usage_monthly (
  user_id text not null,
  month_key text not null,
  total_messages integer not null default 0,
  ai_replies integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, month_key)
);
create trigger autoreply_usage_monthly_updated_at
  before update on public.autoreply_usage_monthly
  for each row execute function public.set_autoreply_updated_at();

alter table public.autoreply_usage_monthly enable row level security;
revoke all on public.autoreply_usage_monthly from public, anon, authenticated;
grant all on public.autoreply_usage_monthly to service_role;

-- Atomic deduplication claims for incoming/outbound Meta message IDs.
create table if not exists public.autoreply_message_claims (
  user_id text not null,
  message_id text not null,
  direction text not null default 'in',
  status text not null default 'claimed',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  primary key (user_id, message_id)
);
create index if not exists autoreply_message_claims_expires_idx
  on public.autoreply_message_claims (expires_at);

alter table public.autoreply_message_claims enable row level security;
revoke all on public.autoreply_message_claims from public, anon, authenticated;
grant all on public.autoreply_message_claims to service_role;

-- Fast bounded recent conversation transcript cache.
create table if not exists public.autoreply_dm_history (
  user_id text not null,
  sender_id text not null,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, sender_id)
);
create trigger autoreply_dm_history_updated_at
  before update on public.autoreply_dm_history
  for each row execute function public.set_autoreply_updated_at();

alter table public.autoreply_dm_history enable row level security;
revoke all on public.autoreply_dm_history from public, anon, authenticated;
grant all on public.autoreply_dm_history to service_role;

-- Bounded reply cache for first-contact identical questions.
create table if not exists public.autoreply_reply_cache (
  user_id text not null,
  automation_id text not null,
  query_key text not null,
  response_text text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, automation_id, query_key)
);
create index if not exists autoreply_reply_cache_expires_idx
  on public.autoreply_reply_cache (expires_at);
create trigger autoreply_reply_cache_updated_at
  before update on public.autoreply_reply_cache
  for each row execute function public.set_autoreply_updated_at();

alter table public.autoreply_reply_cache enable row level security;
revoke all on public.autoreply_reply_cache from public, anon, authenticated;
grant all on public.autoreply_reply_cache to service_role;

-- Audit log for administrator mutations and support sessions.
create table if not exists public.autoreply_admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid,
  admin_email text,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists autoreply_admin_audit_logs_created_idx
  on public.autoreply_admin_audit_logs (created_at desc);
create index if not exists autoreply_admin_audit_logs_entity_idx
  on public.autoreply_admin_audit_logs (entity_type, entity_id, created_at desc);

alter table public.autoreply_admin_audit_logs enable row level security;
revoke all on public.autoreply_admin_audit_logs from public, anon, authenticated;
grant all on public.autoreply_admin_audit_logs to service_role;

-- Public product-catalog image bucket (writes remain service-role signed upload URLs).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog-images', 'catalog-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
