// Registro de una visita al sitio público (sin cookies ni IP).
// Vercel añade el país/región/ciudad aproximados en los encabezados x-vercel-ip-*.
// Inserta con la clave pública; la tabla solo admite inserciones (ver 0006_site_visits.sql).
declare const process: { env: Record<string, string | undefined> };

const URL_ = process.env.VITE_SUPABASE_URL || 'https://mhfgntxckbmxomzegrww.supabase.co';
const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_5IDWIwTL_TD4ys4nkmR1Fw_1Tdf74f-';
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch/i;

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '') || null;
const dec = (v: string | null) => { if (!v) return null; try { return decodeURIComponent(v); } catch { return v; } };

export async function POST(request: Request): Promise<Response> {
  const h = request.headers;
  const ua = h.get('user-agent') || '';
  if (BOT.test(ua) || h.get('sec-gpc') === '1' || h.get('dnt') === '1') return new Response(null, { status: 204 });
  let body: Record<string, unknown> = {};
  try { body = await request.json(); } catch { return new Response(null, { status: 400 }); }
  const path = str(body.path, 200);
  if (!path || !path.startsWith('/')) return new Response(null, { status: 400 });
  const session = str(body.session, 40);
  const country = (h.get('x-vercel-ip-country') || '').toUpperCase();
  const device = /ipad|tablet/i.test(ua) ? 'tablet' : /mobi|android|iphone/i.test(ua) ? 'mobile' : ua ? 'desktop' : 'other';
  const row = {
    path,
    referrer_host: str(body.referrer_host, 200),
    utm_source: str(body.utm_source, 80),
    country: /^[A-Z]{2}$/.test(country) ? country : null,
    region: str(dec(h.get('x-vercel-ip-country-region')), 80),
    city: str(dec(h.get('x-vercel-ip-city')), 120),
    device,
    lang: str(body.lang, 20),
    session: session && /^[a-z0-9]{8,40}$/.test(session) ? session : null,
  };
  try {
    await fetch(`${URL_}/rest/v1/site_visits`, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row),
    });
  } catch { /* la métrica nunca rompe el sitio */ }
  return new Response(null, { status: 204 });
}
