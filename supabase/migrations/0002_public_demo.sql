-- Orbix — demo pública de solo lectura (para el hackathon).
-- Cualquier visitante (sin cuenta) puede LEER los datos de una organización marcada como demo pública.
-- Nadie sin membresía puede escribir. Solo para datos sintéticos.
alter table public.tenants add column if not exists is_public_demo boolean not null default false;

create or replace function public.is_public_demo(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_public_demo from public.tenants where id = t), false);
$$;

drop policy if exists tenants_read on public.tenants;
create policy tenants_read on public.tenants for select using (public.is_member(id) or is_public_demo);

do $$
declare t text;
begin
  foreach t in array array['entities','parties','holdings','capital_events','powers','meetings','obligations'] loop
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select using (public.is_member(tenant_id) or public.is_public_demo(tenant_id))', t || '_read', t);
  end loop;
end $$;
-- documents, audit_log y storage siguen siendo solo para miembros.
