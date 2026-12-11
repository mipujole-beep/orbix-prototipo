-- Orbix by Casiopea — esquema inicial para Supabase (piloto).
-- Pegar completo en Supabase › SQL Editor › New query › Run. Es idempotente: puede correrse de nuevo.
-- Diseño: cada registro guarda sus columnas clave + el registro completo en "data" (jsonb), igual que la app.
-- Seguridad: RLS activado en todas las tablas; cada usuario solo ve los datos de su(s) organización(es).

create extension if not exists pgcrypto;

-- Organizaciones (tenants) y quién pertenece a cada una
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.memberships (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'editor' check (role in ('admin','editor','lector')),
  primary key (tenant_id, user_id)
);

-- Función auxiliar: ¿el usuario actual pertenece a esta organización?
create or replace function public.is_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships m where m.tenant_id = t and m.user_id = auth.uid());
$$;
create or replace function public.can_edit(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships m where m.tenant_id = t and m.user_id = auth.uid() and m.role in ('admin','editor'));
$$;

-- Datos del grupo (mismas colecciones que la app)
create table if not exists public.entities    (id text primary key, tenant_id uuid not null references public.tenants(id) on delete cascade, name text not null, form text, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.parties     (id text primary key, tenant_id uuid not null references public.tenants(id) on delete cascade, name text not null, kind text, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.holdings    (id text primary key, tenant_id uuid not null references public.tenants(id) on delete cascade, owner_id text not null, owned_id text not null, units numeric, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.capital_events (id text primary key, tenant_id uuid not null references public.tenants(id) on delete cascade, entity_id text not null, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.powers      (id text primary key, tenant_id uuid not null references public.tenants(id) on delete cascade, entity_id text not null, grantee text, valid_to date, revoked boolean default false, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.meetings    (id text primary key, tenant_id uuid not null references public.tenants(id) on delete cascade, entity_id text not null, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.obligations (id text primary key, tenant_id uuid not null references public.tenants(id) on delete cascade, entity_id text not null, data jsonb not null, updated_at timestamptz not null default now());

-- Bitácora: solo se agrega, nunca se edita ni se borra
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  at timestamptz not null default now(),
  who text not null,
  user_id uuid default auth.uid(),
  action text not null
);

-- Documentos subidos (el archivo va a Storage, aquí solo la ficha)
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  entity_id text,
  storage_path text not null,
  file_name text not null,
  doc_type text,
  uploaded_by uuid default auth.uid(),
  uploaded_at timestamptz not null default now()
);

create index if not exists holdings_owned_idx on public.holdings (tenant_id, owned_id);
create index if not exists powers_entity_idx on public.powers (tenant_id, entity_id);

-- RLS
alter table public.tenants enable row level security;
alter table public.memberships enable row level security;
drop policy if exists tenants_read on public.tenants;
create policy tenants_read on public.tenants for select using (public.is_member(id));
drop policy if exists memberships_read on public.memberships;
create policy memberships_read on public.memberships for select using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['entities','parties','holdings','capital_events','powers','meetings','obligations','documents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select using (public.is_member(tenant_id))', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format('create policy %I on public.%I for all using (public.can_edit(tenant_id)) with check (public.can_edit(tenant_id))', t || '_write', t);
  end loop;
end $$;

alter table public.audit_log enable row level security;
drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select using (public.is_member(tenant_id));
drop policy if exists audit_insert on public.audit_log;
create policy audit_insert on public.audit_log for insert with check (public.is_member(tenant_id));
-- Sin políticas de update/delete: la bitácora no se puede modificar desde la app.

-- Storage: carpeta privada para documentos, organizada por organización: documentos/<tenant_id>/archivo.pdf
insert into storage.buckets (id, name, public) values ('documentos', 'documentos', false) on conflict (id) do nothing;
drop policy if exists docs_read on storage.objects;
create policy docs_read on storage.objects for select using (bucket_id = 'documentos' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists docs_write on storage.objects;
create policy docs_write on storage.objects for insert with check (bucket_id = 'documentos' and public.can_edit(((storage.foldername(name))[1])::uuid));
