-- Phase 1 foundation for crmPrueba
-- Run in Supabase SQL editor

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_person text,
  email text,
  phone_number text,
  address text,
  plan text not null default 'basic' check (plan in ('basic','pro','golden')),
  status text not null default 'trial' check (status in ('active','trial','suspended')),
  users_count int not null default 0,
  monthly_revenue numeric not null default 0,
  next_billing date,
  logo_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  avatar_url text,
  role text not null default 'agent' check (role in ('superadmin','admin','agent')),
  tenant_id uuid references public.tenants(id) on delete set null,
  phone text,
  created_at timestamptz not null default now()
);

alter table public.tenants enable row level security;
alter table public.profiles enable row level security;

-- Superadmin can read all tenants/profiles
create policy if not exists "superadmin_can_read_all_tenants"
on public.tenants for select
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'superadmin'
  )
);

create policy if not exists "tenant_members_can_read_their_tenant"
on public.tenants for select
using (
  id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
);

create policy if not exists "superadmin_can_read_all_profiles"
on public.profiles for select
using (
  exists (
    select 1 from public.profiles me
    where me.id = auth.uid() and me.role = 'superadmin'
  )
);

create policy if not exists "tenant_members_can_read_profiles_in_tenant"
on public.profiles for select
using (
  tenant_id in (
    select me.tenant_id from public.profiles me where me.id = auth.uid()
  )
);

create policy if not exists "superadmin_can_update_all_profiles"
on public.profiles for update
using (
  exists (
    select 1 from public.profiles me
    where me.id = auth.uid() and me.role = 'superadmin'
  )
)
with check (
  exists (
    select 1 from public.profiles me
    where me.id = auth.uid() and me.role = 'superadmin'
  )
);

create policy if not exists "admin_can_update_profiles_in_tenant"
on public.profiles for update
using (
  exists (
    select 1 from public.profiles me
    where me.id = auth.uid() and me.role = 'admin' and me.tenant_id = profiles.tenant_id
  )
)
with check (
  exists (
    select 1 from public.profiles me
    where me.id = auth.uid() and me.role = 'admin' and me.tenant_id = profiles.tenant_id
  )
);

create policy if not exists "superadmin_can_manage_tenants"
on public.tenants for all
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'superadmin'
  )
)
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'superadmin'
  )
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  phone_number text not null,
  email text,
  avatar_url text,
  tags text[] not null default '{}',
  notes text not null default '',
  company text,
  is_group boolean not null default false,
  lead_stage text not null default 'new',
  last_contact_at timestamptz,
  proposal_follow_up_hours int,
  onboarding_delay_days int,
  created_at timestamptz not null default now()
);

alter table public.contacts enable row level security;

create policy if not exists "tenant_members_can_read_contacts"
on public.contacts for select
using (
  tenant_id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
);

create policy if not exists "tenant_members_can_manage_contacts"
on public.contacts for all
using (
  tenant_id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
)
with check (
  tenant_id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  channel text not null default 'whatsapp',
  status text not null default 'open' check (status in ('open','snoozed','resolved')),
  unread_count int not null default 0,
  last_message text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id text not null,
  content text not null,
  type text not null default 'text',
  status text not null default 'sent',
  ai_agent_id text,
  is_auto_replied boolean not null default false,
  scheduled_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create policy if not exists "tenant_members_can_read_conversations"
on public.conversations for select
using (
  tenant_id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
);

create policy if not exists "tenant_members_can_manage_conversations"
on public.conversations for all
using (
  tenant_id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
)
with check (
  tenant_id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
);

create policy if not exists "tenant_members_can_read_messages"
on public.messages for select
using (
  conversation_id in (
    select c.id from public.conversations c
    where c.tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
  )
);

create policy if not exists "tenant_members_can_manage_messages"
on public.messages for all
using (
  conversation_id in (
    select c.id from public.conversations c
    where c.tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
  )
)
with check (
  conversation_id in (
    select c.id from public.conversations c
    where c.tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
  )
);

create table if not exists public.ai_agents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  role text not null,
  description text,
  system_instruction text not null,
  avatar_url text,
  is_active boolean not null default true,
  is_auto_reply_enabled boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.ai_agents enable row level security;

create policy if not exists "tenant_members_can_read_ai_agents"
on public.ai_agents for select
using (
  tenant_id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
);

create policy if not exists "tenant_members_can_manage_ai_agents"
on public.ai_agents for all
using (
  tenant_id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
)
with check (
  tenant_id in (
    select p.tenant_id from public.profiles p where p.id = auth.uid()
  )
);

create table if not exists public.contact_tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  title text not null,
  due_at timestamptz,
  status text not null default 'pending' check (status in ('pending','done')),
  created_at timestamptz not null default now()
);

create table if not exists public.contact_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  event_type text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

alter table public.contact_tasks enable row level security;
alter table public.contact_events enable row level security;

create policy if not exists "tenant_members_can_read_contact_tasks"
on public.contact_tasks for select
using (
  tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
);

create policy if not exists "tenant_members_can_manage_contact_tasks"
on public.contact_tasks for all
using (
  tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
)
with check (
  tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
);

create policy if not exists "tenant_members_can_read_contact_events"
on public.contact_events for select
using (
  tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
);

create policy if not exists "tenant_members_can_manage_contact_events"
on public.contact_events for all
using (
  tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
)
with check (
  tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
);

-- Bootstrap trigger for profile creation
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'agent')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
