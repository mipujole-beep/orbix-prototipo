-- Orbix — 0003: llaves por despacho y bitácora confiable. Corre después de 0001 (y de 0002 solo en el proyecto de demo).
-- Corrige el hallazgo D04 C-01: antes la llave era solo "id" (p. ej. 'E1'), global para todos los despachos,
-- y una importación podía escribir sobre filas de otro despacho. Ahora la llave es (tenant_id, id).
-- Idempotente: puede correrse de nuevo.

do $$
declare t text;
begin
  foreach t in array array['entities','parties','holdings','capital_events','powers','meetings','obligations'] loop
    if not exists (
      select 1 from pg_constraint c join pg_class r on r.oid = c.conrelid
      where r.relname = t and r.relnamespace = 'public'::regnamespace and c.contype = 'p'
        and array_length(c.conkey, 1) = 2
    ) then
      execute format('alter table public.%I drop constraint if exists %I', t, t || '_pkey');
      execute format('alter table public.%I add constraint %I primary key (tenant_id, id)', t, t || '_pkey');
    end if;
  end loop;
end $$;

-- Bitácora: quien inserta solo puede firmar como sí mismo (D04 A-05). No se puede editar ni borrar.
drop policy if exists audit_insert on public.audit_log;
create policy audit_insert on public.audit_log for insert
  with check (public.is_member(tenant_id) and user_id = auth.uid());
revoke update, delete, truncate on public.audit_log from anon, authenticated;

-- Membresías: solo se administran desde el panel/SQL (sin políticas de escritura para la app).
revoke insert, update, delete on public.memberships from anon, authenticated;
