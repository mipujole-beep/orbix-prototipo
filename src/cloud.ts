import { createClient } from '@supabase/supabase-js';
import { Db, parseBackup } from './data';

/** Proyecto Supabase del piloto. La clave "publishable" es pública por diseño: el acceso lo limita RLS. */
export const SUPABASE_URL = (import.meta.env as Record<string, string | undefined>).VITE_SUPABASE_URL || 'https://mhfgntxckbmxomzegrww.supabase.co';
export const SUPABASE_KEY = (import.meta.env as Record<string, string | undefined>).VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_5IDWIwTL_TD4ys4nkmR1Fw_1Tdf74f-';
/** Organización de demostración pública (solo datos sintéticos, solo lectura). */
export const DEMO_TENANT = '6f2b7c1e-0000-4000-8000-000000000d30';

let client: ReturnType<typeof createClient> | null = null;
function sb() { return (client ??= createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } })); }

const TABLES = { entities: 'entities', parties: 'parties', holdings: 'holdings', events: 'capital_events', powers: 'powers', meetings: 'meetings', obligations: 'obligations' } as const;

/** Lee la demo pública desde Supabase y la devuelve como base de la app (validada igual que un respaldo). */
export async function loadDemoFromCloud(tenant = DEMO_TENANT): Promise<Db> {
  const out: Record<string, unknown[]> = {};
  await Promise.all(Object.entries(TABLES).map(async ([key, table]) => {
    const { data, error } = await sb().from(table).select('id, data').eq('tenant_id', tenant).order('id');
    if (error) throw new Error(`Supabase (${table}): ${error.message}`);
    out[key] = (data as { id: string; data: unknown }[]).sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true })).map((r) => r.data);
  }));
  if (!(out.entities as unknown[]).length) throw new Error('La demo en Supabase está vacía.');
  // Defensa: si el texto llegó con la codificación dañada (p. ej. "MÃ©xico" o "M√©xico"), no se usa.
  if (/[√]|Ã[©¡­³º±]/.test(JSON.stringify(out))) throw new Error('Los datos de Supabase llegaron con acentos dañados; se usa el ejemplo local.');
  return parseBackup(JSON.stringify({ ...out, audit: [{ at: new Date().toISOString(), who: 'sistema', action: 'Datos de demostración leídos desde Supabase' }] }));
}
