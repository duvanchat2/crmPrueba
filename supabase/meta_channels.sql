-- Meta WhatsApp Embedded Signup scaffolding tables

create table if not exists public.meta_assets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  business_id text,
  waba_id text,
  phone_number_id text,
  display_phone_number text,
  status text not null default 'pending' check (status in ('pending','connected','error')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.channel_credentials (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  provider text not null check (provider in ('meta_whatsapp')),
  token_ref text,
  token_last4 text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.webhook_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  provider text not null check (provider in ('meta_whatsapp')),
  webhook_url text,
  verify_token_hint text,
  status text not null default 'pending' check (status in ('pending','verified','error')),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.meta_assets enable row level security;
alter table public.channel_credentials enable row level security;
alter table public.webhook_subscriptions enable row level security;

-- tenant read/write (using drop/create style for compatibility)
drop policy if exists "tenant_manage_meta_assets" on public.meta_assets;
create policy "tenant_manage_meta_assets" on public.meta_assets for all
using (tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid()))
with check (tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid()));

drop policy if exists "tenant_manage_channel_credentials" on public.channel_credentials;
create policy "tenant_manage_channel_credentials" on public.channel_credentials for all
using (tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid()))
with check (tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid()));

drop policy if exists "tenant_manage_webhook_subscriptions" on public.webhook_subscriptions;
create policy "tenant_manage_webhook_subscriptions" on public.webhook_subscriptions for all
using (tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid()))
with check (tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid()));

-- superadmin override
drop policy if exists "superadmin_meta_assets" on public.meta_assets;
create policy "superadmin_meta_assets" on public.meta_assets for all
using (exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'superadmin'))
with check (exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'superadmin'));

drop policy if exists "superadmin_channel_credentials" on public.channel_credentials;
create policy "superadmin_channel_credentials" on public.channel_credentials for all
using (exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'superadmin'))
with check (exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'superadmin'));

drop policy if exists "superadmin_webhook_subscriptions" on public.webhook_subscriptions;
create policy "superadmin_webhook_subscriptions" on public.webhook_subscriptions for all
using (exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'superadmin'))
with check (exists (select 1 from public.profiles me where me.id = auth.uid() and me.role = 'superadmin'));
