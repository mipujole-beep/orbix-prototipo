import { sb } from '../cloud';
import { DEFAULT_CONTENT, normalize, type SiteContent } from './content';

/**
 * Persistencia del contenido del sitio (migración 0005_site_content.sql).
 * - Lectura pública (anon) de la fila id='published'.
 * - Borrador (id='draft'), publicación e historial: solo editoras del sitio (RLS: site_editors).
 * - Sin cuenta de editora o sin conexión, el panel trabaja en «modo local» (localStorage).
 */
export const LOCAL_DRAFT_KEY = 'orbix-site-draft-v1';
const TIMEOUT_MS = 8000;

function withTimeout<T>(p: PromiseLike<T>, ms = TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error('Sin respuesta del servidor.')), ms);
    Promise.resolve(p).then((v) => { clearTimeout(id); resolve(v); }, (e) => { clearTimeout(id); reject(e); });
  });
}

type Res = PromiseLike<{ error: { message: string } | null }>;
/** El cliente no tiene tipos generados del esquema: estas tres operaciones de escritura se tipan a mano. */
const write = (table: string) => sb().from(table) as unknown as { upsert: (row: Record<string, unknown>) => Res; insert: (row: Record<string, unknown>) => Res };

async function userId(): Promise<string | null> {
  const { data } = await sb().auth.getSession();
  return data.session?.user.id ?? null;
}

async function readRow(id: 'published' | 'draft'): Promise<SiteContent | null> {
  const { data, error } = await withTimeout(sb().from('site_content').select('content').eq('id', id).maybeSingle());
  if (error) throw new Error(error.message);
  const row = data as { content?: unknown } | null;
  return row && row.content ? normalize(row.content) : null;
}

/** Versión publicada. Nunca falla: ante error o ausencia devuelve los textos de marca predeterminados. */
export async function loadPublished(): Promise<SiteContent> {
  try { return (await readRow('published')) ?? DEFAULT_CONTENT; } catch { return DEFAULT_CONTENT; }
}

/** Borrador en la nube (solo editoras). null si no hay. */
export async function loadDraft(): Promise<SiteContent | null> {
  return readRow('draft');
}

export async function saveDraft(content: SiteContent): Promise<void> {
  const uid = await userId();
  if (!uid) throw new Error('Inicia sesión con una cuenta de editora.');
  const { error } = await withTimeout(write('site_content').upsert({ id: 'draft', content: normalize(content), updated_by: uid, updated_at: new Date().toISOString() }));
  if (error) throw new Error(error.message);
}

/** Publica para todo el público y deja la versión en el historial. */
export async function publish(content: SiteContent): Promise<void> {
  const uid = await userId();
  if (!uid) throw new Error('Inicia sesión con una cuenta de editora.');
  const clean = normalize(content);
  const now = new Date().toISOString();
  const { error } = await withTimeout(write('site_content').upsert({ id: 'published', content: clean, updated_by: uid, updated_at: now }));
  if (error) throw new Error(error.message);
  const { error: e2 } = await withTimeout(write('site_content_versions').insert({ content: clean, published_by: uid }));
  if (e2) throw new Error(e2.message);
  // El borrador queda igual a lo publicado.
  await withTimeout(write('site_content').upsert({ id: 'draft', content: clean, updated_by: uid, updated_at: now }));
}

export interface SiteVersion { version: number; publishedAt: string; publishedBy: string | null; content: SiteContent }

export async function listVersions(limit = 30): Promise<SiteVersion[]> {
  const { data, error } = await withTimeout(sb().from('site_content_versions').select('version, content, published_at, published_by').order('version', { ascending: false }).limit(limit));
  if (error) throw new Error(error.message);
  return ((data ?? []) as { version: number; content: unknown; published_at: string; published_by: string | null }[])
    .map((r) => ({ version: r.version, publishedAt: r.published_at, publishedBy: r.published_by, content: normalize(r.content) }));
}

/** ¿La persona con sesión es editora del sitio? (RLS solo le deja ver su propia fila). */
export async function isSiteEditor(): Promise<boolean> {
  try {
    const uid = await userId();
    if (!uid) return false;
    const { data, error } = await withTimeout(sb().from('site_editors').select('user_id').eq('user_id', uid).limit(1));
    return !error && Array.isArray(data) && data.length > 0;
  } catch { return false; }
}

/* ---- Modo local ---- */
export function loadLocalDraft(): SiteContent | null {
  try { const raw = localStorage.getItem(LOCAL_DRAFT_KEY); return raw ? normalize(JSON.parse(raw)) : null; } catch { return null; }
}
export function saveLocalDraft(content: SiteContent): void {
  localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(normalize(content)));
}

/* ---- Exportar / importar ---- */
export const exportJson = (content: SiteContent) => JSON.stringify(normalize(content), null, 2);
/** Lee un JSON exportado; lanza un error claro si no es JSON. Todo pasa por normalize. */
export function importJson(text: string): SiteContent {
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error('El archivo no es un JSON válido.'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('El archivo no tiene el formato del contenido del sitio.');
  return normalize(parsed);
}

/* ---- Métricas de visitas (migración 0006_site_visits.sql; solo editoras) ---- */
export interface VisitCount { key: string; n: number }
export interface VisitDay { day: string; visits: number; sessions: number }
export interface VisitStats {
  since: string; visits: number; sessions: number; by_day: VisitDay[];
  pages: VisitCount[]; referrers: VisitCount[]; countries: VisitCount[]; cities: VisitCount[];
  devices: VisitCount[]; langs: VisitCount[]; sources: VisitCount[];
}
export type VisitDays = 7 | 30 | 90;
/** Error de la consulta con el código técnico de Postgres/PostgREST (p. ej. 42501, PGRST202). */
export class StatsError extends Error {
  code: string;
  constructor(message: string, code = '') { super(message); this.name = 'StatsError'; this.code = code; }
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0);
const counts = (v: unknown): VisitCount[] => (Array.isArray(v) ? v : [])
  .map((r) => ({ key: String((r as { key?: unknown })?.key ?? ''), n: num((r as { n?: unknown })?.n) }))
  .filter((r) => r.n > 0);

/** Normaliza el JSON de site_visit_stats para que la interfaz nunca reciba formas inesperadas. */
export function parseVisitStats(raw: unknown): VisitStats {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    since: typeof o.since === 'string' ? o.since : new Date().toISOString(),
    visits: num(o.visits), sessions: num(o.sessions),
    by_day: (Array.isArray(o.by_day) ? o.by_day : []).map((d) => {
      const r = (d ?? {}) as Record<string, unknown>;
      return { day: String(r.day ?? '').slice(0, 10), visits: num(r.visits), sessions: num(r.sessions) };
    }).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.day)),
    pages: counts(o.pages), referrers: counts(o.referrers), countries: counts(o.countries), cities: counts(o.cities),
    devices: counts(o.devices), langs: counts(o.langs), sources: counts(o.sources),
  };
}

/** Resumen agregado de visitas. Los errores se propagan (StatsError) para que el panel los muestre. */
export async function loadVisitStats(days: VisitDays): Promise<VisitStats> {
  const { data, error } = await withTimeout(sb().rpc('site_visit_stats' as never, { days } as never) as unknown as PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>);
  if (error) throw new StatsError(error.message, error.code ?? '');
  return parseVisitStats(data);
}
