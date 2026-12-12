-- Orbix — 0004: el proyecto queda solo para el piloto privado (decisión PO 2026-12-11, hallazgo D04 A-02).
-- La demo pública ya no vive en Supabase (sus datos sintéticos vienen dentro de la app).
-- Quita la organización de demostración, la lectura anónima y la marca is_public_demo. Idempotente.

delete from public.tenants where id = '6f2b7c1e-0000-4000-8000-000000000d30';  -- en cascada borra sus datos sintéticos

do $$
declare t text;
begin
  foreach t in array array['entities','parties','holdings','capital_events','powers','meetings','obligations'] loop
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select using (public.is_member(tenant_id))', t || '_read', t);
  end loop;
end $$;
drop policy if exists tenants_read on public.tenants;
create policy tenants_read on public.tenants for select using (public.is_member(id));
drop function if exists public.is_public_demo(uuid);
alter table public.tenants drop column if exists is_public_demo;

-- Sin sesión no se toca nada: el rol anónimo no tiene permisos sobre las tablas de datos.
revoke all on public.tenants, public.memberships, public.entities, public.parties, public.holdings,
  public.capital_events, public.powers, public.meetings, public.obligations, public.audit_log, public.documents from anon;
