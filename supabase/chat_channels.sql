-- WhatsApp Cloud API channel foundation

create table if not exists public.chat_channels (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  provider text not null check (provider in ('whatsapp_cloud','whatsapp_evolution','telegram','instagram')),
  name text not null,
  status text not null default 'disconnected' check (status in ('connected','disconnected','error')),
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.chat_channels enable row level security;

drop policy if exists "tenant_members_can_read_chat_channels" on public.chat_channels;
create policy "tenant_members_can_read_chat_channels"
on public.chat_channels for select
using (
  tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
);

drop policy if exists "tenant_members_can_manage_chat_channels" on public.chat_channels;
create policy "tenant_members_can_manage_chat_channels"
on public.chat_channels for all
using (
  tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
)
with check (
  tenant_id in (select p.tenant_id from public.profiles p where p.id = auth.uid())
);

drop policy if exists "superadmin_manage_chat_channels" on public.chat_channels;
create policy "superadmin_manage_chat_channels"
on public.chat_channels for all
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
