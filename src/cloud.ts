import { createClient } from '@supabase/supabase-js';
import { Db, parseBackup } from './data';

/**
 * Proyecto Supabase del piloto (privado). La demo pública ya no usa Supabase: sus datos sintéticos
 * vienen dentro de la app (decisión PO 2026-12-11, hallazgo D04 A-02). Aquí solo hay datos de despachos,
 * visibles únicamente con sesión y membresía (RLS). La clave "publishable" es pública por diseño.
 */
const env = import.meta.env as Record<string, string | undefined>;
export const APP_URL = env.VITE_SUPABASE_URL || 'https://mhfgntxckbmxomzegrww.supabase.co';
export const APP_KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_5IDWIwTL_TD4ys4nkmR1Fw_1Tdf74f-';

let appClient: ReturnType<typeof createClient> | null = null;
/** Cliente único. La sesión se guarda en este navegador (clave propia) y se renueva sola. */
export function sb() { return (appClient ??= createClient(APP_URL, APP_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'orbix-auth-v1' } })); }

const TABLES = { entities: 'entities', parties: 'parties', holdings: 'holdings', events: 'capital_events', powers: 'powers', meetings: 'meetings', obligations: 'obligations' } as const;

/** Lee los datos de un despacho al que pertenece la persona (RLS decide qué puede ver). */
export async function loadTenant(tenant: string): Promise<Db> {
  return readTenant(sb(), tenant, { allowEmpty: true, note: 'Datos del despacho leídos desde la nube' });
}

async function readTenant(client: ReturnType<typeof sb>, tenant: string, opts: { allowEmpty: boolean; note: string }): Promise<Db> {
  const out: Record<string, unknown[]> = {};
  await Promise.all(Object.entries(TABLES).map(async ([key, table]) => {
    const { data, error } = await client.from(table).select('id, data').eq('tenant_id', tenant).order('id');
    if (error) throw new Error(`Supabase (${table}): ${error.message}`);
    out[key] = (data as { id: string; data: unknown }[]).sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true })).map((r) => r.data);
  }));
  if (!opts.allowEmpty && !(out.entities as unknown[]).length) throw new Error('La demo en Supabase está vacía.');
  // Defensa: si el texto llegó con la codificación dañada (p. ej. "MÃ©xico" o "M√©xico"), no se usa.
  if (/[√]|Ã[©¡­³º±]/.test(JSON.stringify(out))) throw new Error('Los datos de Supabase llegaron con acentos dañados; se usa el ejemplo local.');
  return parseBackup(JSON.stringify({ ...out, audit: [{ at: new Date().toISOString(), who: 'sistema', action: opts.note }] }));
}
