import type { Db } from './data';

/** Convierte los datos de la app en un script SQL para Supabase (SQL Editor). Solo genera texto; no se conecta a nada. */
const q = (v: unknown) => (v === null || v === undefined || v === '' ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const j = (v: unknown) => `${q(JSON.stringify(v))}::jsonb`;

export function buildSupabaseSql(db: Db, tenantName: string, tenantId: string, publicDemo = false): string {
  const T = q(tenantId);
  const rows: string[] = [];
  const ins = (table: string, cols: string[], vals: string[][]) => { if (vals.length) rows.push(`insert into public.${table} (${cols.join(', ')}) values\n${vals.map((v) => `  (${v.join(', ')})`).join(',\n')}\non conflict (id) do update set data = excluded.data, updated_at = now();`); };
  ins('entities', ['id', 'tenant_id', 'name', 'form', 'data'], db.entities.map((e) => [q(e.id), T, q(e.name), q(e.form), j(e)]));
  ins('parties', ['id', 'tenant_id', 'name', 'kind', 'data'], db.parties.map((p) => [q(p.id), T, q(p.name), q(p.kind), j(p)]));
  ins('holdings', ['id', 'tenant_id', 'owner_id', 'owned_id', 'units', 'data'], db.holdings.map((h) => [q(h.id), T, q(h.ownerId), q(h.ownedId), String(Number(h.units) || 0), j(h)]));
  ins('capital_events', ['id', 'tenant_id', 'entity_id', 'data'], db.events.map((x) => [q(x.id), T, q(x.entityId), j(x)]));
  ins('powers', ['id', 'tenant_id', 'entity_id', 'grantee', 'valid_to', 'revoked', 'data'], db.powers.map((p) => [q(p.id), T, q(p.entityId), q(p.grantee), /^\d{4}-\d{2}-\d{2}$/.test(p.validTo ?? '') ? q(p.validTo) : 'null', String(!!p.revoked), j(p)]));
  ins('meetings', ['id', 'tenant_id', 'entity_id', 'data'], db.meetings.map((m) => [q(m.id), T, q(m.entityId), j(m)]));
  ins('obligations', ['id', 'tenant_id', 'entity_id', 'data'], db.obligations.map((o) => [q(o.id), T, q(o.entityId), j(o)]));
  const audit = [...db.audit].reverse().map((a) => `  (${T}, ${q(a.at)}, ${q(a.who)}, ${q(a.action)})`);
  return [
    `-- Orbix › importación para Supabase, generada el ${new Date().toISOString()}`,
    `-- Antes: correr supabase/migrations/0001_orbix_schema.sql. Pegar este archivo en SQL Editor › Run.`,
    `-- Contiene ${db.entities.length} sociedades, ${db.parties.length} personas, ${db.holdings.length} participaciones, ${db.powers.length} poderes. Revise que solo haya datos autorizados.`,
    'begin;',
    publicDemo ? `insert into public.tenants (id, name, is_public_demo) values (${T}, ${q(tenantName || 'Demo pública')}, true) on conflict (id) do update set is_public_demo = true;` : `insert into public.tenants (id, name) values (${T}, ${q(tenantName || 'Mi organización')}) on conflict (id) do nothing;`,
    ...rows,
    audit.length ? `insert into public.audit_log (tenant_id, at, who, action) values\n${audit.join(',\n')};` : '',
    `insert into public.audit_log (tenant_id, who, action) values (${T}, 'Importación', 'Datos importados desde Orbix (respaldo SQL)');`,
    'commit;',
    '',
  ].filter(Boolean).join('\n\n');
}
