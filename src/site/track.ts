/**
 * Métricas de visitas propias y sin cookies (ver supabase/migrations/0006_site_visits.sql y api/visit.ts).
 * - Nada persistente: el identificador de sesión vive en sessionStorage (se borra al cerrar la pestaña).
 * - No se envía la URL de origen completa, solo su dominio, y solo si es otro sitio.
 * - No cuenta: entornos locales, Global Privacy Control / Do Not Track, el panel (#panel) ni al equipo con sesión.
 * - Una visita por vista lógica ('/' inicio, '/demo' aplicación) y por sesión. Nunca lanza errores.
 */

export type VisitView = '/' | '/demo';
export interface VisitPayload { path: string; referrer_host: string | null; utm_source: string | null; lang: string | null; session: string }

/** Lo que el rastreador necesita saber del navegador; separado para poder probarlo sin DOM. */
export interface VisitEnv {
  hostname: string;
  pathname: string;
  search: string;
  hash: string;
  referrer: string;
  language: string | null | undefined;
  gpc?: boolean;
  dnt?: string | null;
  signedIn: boolean;
}

export const SESSION_KEY = 'orbix-visit-s';
export const SEEN_KEY = 'orbix-visit-seen';
const AUTH_KEY = 'orbix-auth-v1'; // sesión de Supabase (src/cloud.ts): si existe, es alguien del equipo
const ENDPOINT = '/api/visit';

const isLocalHost = (h: string) => {
  const host = h.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '' || host.endsWith('.localhost') || host.endsWith('.local');
};

/** Motivo para no registrar la visita, o null si se puede registrar. */
export function skipReason(env: VisitEnv): string | null {
  if (isLocalHost(env.hostname)) return 'local';
  if (env.gpc === true || env.dnt === '1') return 'privacy';
  if (env.hash === '#panel') return 'panel';
  if (env.signedIn) return 'signed-in';
  return null;
}

/** Dominio de la página de origen solo si es otro sitio; nunca la URL completa. */
export function referrerHost(referrer: string, hostname: string): string | null {
  if (!referrer) return null;
  try {
    const h = new URL(referrer).hostname.toLowerCase();
    if (!h || h === hostname.toLowerCase()) return null;
    return h.slice(0, 200);
  } catch { return null; }
}

export function utmSource(search: string): string | null {
  try {
    const v = new URLSearchParams(search).get('utm_source');
    const t = v ? v.trim().slice(0, 80) : '';
    return t || null;
  } catch { return null; }
}

/** Ruta registrada: la ruta del documento más la vista lógica (p. ej. '/' + '/demo' → '/demo'). */
export function visitPath(pathname: string, view: VisitView): string {
  const base = (pathname || '/').replace(/\/+$/, '');
  const p = view === '/' ? base || '/' : `${base}${view}`;
  return p.slice(0, 200);
}

export function buildPayload(view: VisitView, env: VisitEnv, session: string): VisitPayload {
  return {
    path: visitPath(env.pathname, view),
    referrer_host: referrerHost(env.referrer, env.hostname),
    utm_source: utmSource(env.search),
    lang: env.language ? env.language.slice(0, 20) : null,
    session,
  };
}

/** Identificador aleatorio [a-z0-9]{16}. */
export function newSessionId(rand: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(rand(16), (b) => abc[b % abc.length]).join('');
}
export const isSessionId = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9]{16}$/.test(s);

/* ---- Navegador ---- */
const memSeen = new Set<string>();
let memSession: string | null = null;

function ss(): Storage | null { try { return window.sessionStorage; } catch { return null; } }

function sessionId(): string {
  const s = ss();
  try { const v = s?.getItem(SESSION_KEY); if (isSessionId(v)) return v; } catch { /* ignore */ }
  const id = memSession ?? newSessionId();
  memSession = id;
  try { s?.setItem(SESSION_KEY, id); } catch { /* ignore */ }
  return id;
}

/** Marca la vista como registrada; devuelve false si ya lo estaba en esta sesión. */
function markSeen(view: VisitView): boolean {
  if (memSeen.has(view)) return false;
  const s = ss();
  let list: string[] = [];
  try { const raw = s?.getItem(SEEN_KEY); const parsed: unknown = raw ? JSON.parse(raw) : []; if (Array.isArray(parsed)) list = parsed.filter((x) => typeof x === 'string'); } catch { /* ignore */ }
  if (list.includes(view)) { memSeen.add(view); return false; }
  memSeen.add(view);
  try { s?.setItem(SEEN_KEY, JSON.stringify([...list, view])); } catch { /* ignore */ }
  return true;
}

function readEnv(signedIn: boolean): VisitEnv {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  let auth = false;
  try { auth = !!window.localStorage.getItem(AUTH_KEY); } catch { /* ignore */ }
  return {
    hostname: location.hostname, pathname: location.pathname, search: location.search, hash: location.hash,
    referrer: document.referrer, language: nav.language, gpc: nav.globalPrivacyControl,
    dnt: nav.doNotTrack ?? (window as Window & { doNotTrack?: string | null }).doNotTrack ?? null,
    signedIn: signedIn || auth,
  };
}

function send(payload: VisitPayload): void {
  const body = JSON.stringify(payload);
  try {
    if (typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }))) return;
  } catch { /* se intenta con fetch */ }
  try { void fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' }, credentials: 'omit' }).catch(() => {}); } catch { /* ignore */ }
}

/** Registra la vista (una vez por sesión). Se difiere para no competir con el primer render. */
export function trackVisit(view: VisitView, opts: { signedIn?: boolean } = {}): void {
  try {
    if (typeof window === 'undefined') return;
    const env = readEnv(!!opts.signedIn);
    if (skipReason(env)) return;
    if (!markSeen(view)) return;
    const payload = buildPayload(view, env, sessionId());
    setTimeout(() => { try { send(payload); } catch { /* ignore */ } }, 0);
  } catch { /* la métrica nunca rompe el sitio */ }
}
