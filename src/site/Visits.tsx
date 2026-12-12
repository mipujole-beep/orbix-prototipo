import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { loadVisitStats, StatsError, type VisitCount, type VisitDay, type VisitDays, type VisitStats } from './store';

/**
 * Pestaña «Visitas» del panel del sitio: métricas propias, agregadas en la base (site_visit_stats, 0006).
 * Solo lectura. Sin cookies ni IP: país y ciudad los calcula Vercel de forma aproximada.
 */

export const PERIODS: VisitDays[] = [7, 30, 90];
const nf = new Intl.NumberFormat('es-MX');
const n1 = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pctF = new Intl.NumberFormat('es-MX', { style: 'percent', maximumFractionDigits: 0 });
const dayShort = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayLong = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const dateMed = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const safeNames = (type: 'region' | 'language') => { try { return new Intl.DisplayNames('es', { type }); } catch { return null; } };
const regionNames = safeNames('region');
const langNames = safeNames('language');
const cap = (s: string) => s.charAt(0).toLocaleUpperCase('es-MX') + s.slice(1);

const parseDay = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd)); };
const dayKey = (t: Date) => t.toISOString().slice(0, 10);

/** Rellena con ceros los días sin visitas, desde «since» hasta hoy (UTC, como agrupa la base). */
export function fillDays(byDay: VisitDay[], since: string, now = new Date()): VisitDay[] {
  const map = new Map(byDay.map((d) => [d.day, d]));
  const start = new Date(since); const s = Number.isNaN(start.getTime()) ? new Date(now.getTime() - 29 * 864e5) : start;
  const out: VisitDay[] = [];
  const cur = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let i = 0; cur.getTime() <= end && i < 400; i++) {
    const k = dayKey(cur); out.push(map.get(k) ?? { day: k, visits: 0, sessions: 0 });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

/* ---- Etiquetas de cada lista ---- */
const DEVICE: Record<string, string> = { desktop: 'Computadora', mobile: 'Celular', tablet: 'Tableta', other: 'Otro' };
const pageLabel = (k: string): [string, string?] => (k === '/' ? ['Inicio', '/'] : k === '/demo' ? ['Demo de la aplicación', '/demo'] : [k]);
const refLabel = (k: string): [string, string?] => (k === 'directo' ? ['Directo / sin origen'] : [k]);
const countryLabel = (k: string): [string, string?] => {
  if (!/^[A-Z]{2}$/.test(k)) return ['Desconocido'];
  let name = k; try { name = regionNames?.of(k) ?? k; } catch { /* ignore */ }
  return [name, k];
};
const cityLabel = (k: string): [string, string?] => {
  const parts = k.split(', ');
  const cc = parts[parts.length - 1];
  if (parts.length > 1 && /^[A-Z]{2}$/.test(cc)) return [parts.slice(0, -1).join(', '), countryLabel(cc)[0]];
  return [k];
};
const langLabel = (k: string): [string, string?] => {
  if (!k || k === '??') return ['Desconocido'];
  let name = k; try { name = langNames?.of(k) ?? k; } catch { /* ignore */ }
  return [cap(name), name === k ? undefined : k];
};
const deviceLabel = (k: string): [string, string?] => [DEVICE[k] ?? 'Otro'];
const plain = (k: string): [string, string?] => [k];

/* ---- Datos ficticios solo en desarrollo (…?visitas-demo). En producción esta rama no existe. ---- */
const demoStats: ((days: VisitDays) => VisitStats) | null = (import.meta.env as { DEV?: boolean }).DEV ? (days) => {
  let seed = days * 7919;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const now = new Date();
  const since = new Date(now.getTime() - days * 864e5).toISOString();
  const by_day = fillDays([], since, now).map((d, i) => {
    const wd = parseDay(d.day).getUTCDay();
    const base = 14 + i * 0.25 + (wd === 0 || wd === 6 ? -7 : 4);
    const visits = Math.max(0, Math.round(base + rnd() * 16 + (i === Math.floor(days * 0.6) ? 38 : 0)));
    return { day: d.day, visits, sessions: Math.round(visits * (0.62 + rnd() * 0.12)) };
  });
  const visits = by_day.reduce((a, d) => a + d.visits, 0);
  const sessions = by_day.reduce((a, d) => a + d.sessions, 0);
  const split = (pairs: [string, number][]) => pairs.map(([key, w]) => ({ key, n: Math.max(1, Math.round(visits * w)) }));
  return {
    since, visits, sessions, by_day,
    pages: split([['/', 0.71], ['/demo', 0.29]]),
    referrers: split([['directo', 0.44], ['www.linkedin.com', 0.23], ['www.google.com', 0.17], ['t.co', 0.06], ['casiopea.mx', 0.05], ['duckduckgo.com', 0.02]]),
    countries: split([['MX', 0.74], ['US', 0.11], ['ES', 0.05], ['CO', 0.03], ['AR', 0.02], ['??', 0.02]]),
    cities: split([['Ciudad de México, CMX, MX', 0.38], ['Monterrey, NLE, MX', 0.12], ['Guadalajara, JAL, MX', 0.1], ['Querétaro, QUE, MX', 0.05], ['Austin, TX, US', 0.03], ['Madrid, M, ES', 0.03]]),
    devices: split([['desktop', 0.68], ['mobile', 0.28], ['tablet', 0.03], ['other', 0.01]]),
    langs: split([['es', 0.86], ['en', 0.12], ['pt', 0.02]]),
    sources: split([['linkedin', 0.14], ['boletin-diciembre', 0.06], ['hackathon', 0.03]]),
  };
} : null;
const demoRequested = () => { try { return new URLSearchParams(window.location.search).has('visitas-demo'); } catch { return false; } };
/** Solo en desarrollo: …?visitas o …?visitas-demo abre el panel directamente en esta pestaña. */
export const devOpenVisits = () => { if (!demoStats) return false; try { const q = new URLSearchParams(window.location.search); return q.has('visitas') || q.has('visitas-demo'); } catch { return false; } };

/* ---------------- Barra lateral ---------------- */
export function VisitsSide({ days, setDays }: { days: VisitDays; setDays: (d: VisitDays) => void }) {
  return (
    <div className="vz-side">
      <div className="se-row">
        <span className="se-lbl" id="vz-period-l">Periodo</span>
        <div className="se-seg" role="radiogroup" aria-labelledby="vz-period-l">
          {PERIODS.map((d) => <button key={d} type="button" role="radio" aria-checked={days === d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d} días</button>)}
        </div>
      </div>
      <p className="se-note">Sin cookies ni IP. País y ciudad son aproximados.</p>
      <p className="se-note">Se cuenta una visita por página y por sesión de pestaña. No se cuentan las visitas desde entornos locales, del equipo con sesión iniciada ni de navegadores con «No rastrear» o Global Privacy Control.</p>
    </div>
  );
}

/* ---------------- Vista principal ---------------- */
type State = { kind: 'loading' } | { kind: 'error'; code: string; message: string } | { kind: 'ok'; data: VisitStats };

export default function Visits({ mode, days }: { mode: 'checking' | 'cloud' | 'local'; days: VisitDays }) {
  const demo = demoStats && demoRequested() ? demoStats : null;
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (demo) { setState({ kind: 'ok', data: demo(days) }); return; }
    if (mode !== 'cloud') return;
    let alive = true;
    setState({ kind: 'loading' });
    loadVisitStats(days).then(
      (data) => { if (alive) setState({ kind: 'ok', data }); },
      (e: unknown) => { if (alive) setState({ kind: 'error', code: e instanceof StatsError ? e.code : '', message: e instanceof Error ? e.message : String(e) }); },
    );
    return () => { alive = false; };
  }, [mode, days, nonce, demo]);

  const head = (
    <header className="vz-head">
      <h2>Visitas al sitio</h2>
      <p>Últimos {days} días{state.kind === 'ok' ? ` · desde el ${dateMed.format(new Date(state.data.since))}` : ''}{demo ? ' · datos ficticios de desarrollo' : ''}</p>
    </header>
  );

  let body: React.ReactNode;
  if (!demo && mode === 'checking') body = <p className="vz-msg" role="status">Comprobando acceso…</p>;
  else if (!demo && mode === 'local') body = (
    <div className="vz-msg vz-box" role="note">
      <h3>Las métricas requieren una cuenta de editora</h3>
      <p>Para ver las visitas, entra con una cuenta de editora del sitio. Además, en Supabase debe estar corrida la migración <code>0006_site_visits.sql</code> (después de la 0005).</p>
      <p className="vz-small">En modo local no se consulta ninguna métrica.</p>
    </div>
  );
  else if (state.kind === 'loading') body = <p className="vz-msg" role="status">Cargando las métricas…</p>;
  else if (state.kind === 'error') {
    const missing = state.code === 'PGRST202' || state.code === '42883' || /site_visit_stats/.test(state.message);
    const denied = state.code === '42501';
    body = (
      <div className="vz-msg vz-box err" role="alert">
        <h3>{missing ? 'Falta preparar las métricas en Supabase' : denied ? 'Tu cuenta no puede ver las métricas' : 'No se pudieron cargar las métricas'}</h3>
        <p>{missing ? 'Corre la migración 0006_site_visits.sql en el SQL Editor de Supabase y vuelve a intentarlo.' : denied ? 'Solo las editoras del sitio pueden consultar las visitas. Pide que agreguen tu cuenta a site_editors.' : 'Revisa tu conexión e inténtalo de nuevo en un momento.'}</p>
        <button type="button" className="se-b sm" onClick={() => setNonce((x) => x + 1)}>Reintentar</button>
        <p className="vz-small se-mono">{state.code ? `Código ${state.code} · ` : ''}{state.message}</p>
      </div>
    );
  } else if (state.data.visits === 0) body = (
    <div className="vz-msg vz-box" role="status">
      <h3>Aún no hay visitas en este periodo</h3>
      <p>Las visitas aparecen aquí unos segundos después de que alguien abre el sitio público. Tus propias visitas con sesión iniciada no se cuentan.</p>
    </div>
  );
  else body = <Report data={state.data} />;

  return <div className="vz">{head}{body}</div>;
}

function Report({ data }: { data: VisitStats }) {
  const series = useMemo(() => fillDays(data.by_day, data.since), [data]);
  const pps = data.sessions ? n1.format(data.visits / data.sessions) : '—';
  const total = data.visits;
  return (
    <>
      <dl className="vz-kpis">
        <div><dt>Visitas</dt><dd>{nf.format(data.visits)}</dd></div>
        <div><dt>Sesiones</dt><dd>{nf.format(data.sessions)}</dd></div>
        <div><dt>Páginas por sesión</dt><dd>{pps}</dd></div>
      </dl>
      <section className="vz-card" aria-labelledby="vz-daily">
        <div className="vz-card-h">
          <h3 id="vz-daily">Visitas por día</h3>
          <ul className="vz-legend" aria-hidden="true"><li><i className="sw v" />Visitas</li><li><i className="sw s" />Sesiones</li></ul>
        </div>
        <DailyChart days={series} />
      </section>
      <div className="vz-grid">
        <RankList title="Páginas" items={data.pages} total={total} label={pageLabel} />
        <RankList title="De dónde llegan" items={data.referrers} total={total} label={refLabel} />
        <RankList title="Países" items={data.countries} total={total} label={countryLabel} />
        <RankList title="Ciudades" items={data.cities} total={total} label={cityLabel} empty="Sin ciudad identificada en este periodo." />
        <RankList title="Dispositivos" items={data.devices} total={total} label={deviceLabel} />
        <RankList title="Idiomas" items={data.langs} total={total} label={langLabel} />
        <RankList title="Campañas" items={data.sources} total={total} label={plain} empty="Ninguna visita llegó con utm_source en este periodo." note="Enlaces con ?utm_source=…" />
      </div>
    </>
  );
}

/* ---------------- Lista ordenada con barras de proporción ---------------- */
function RankList({ title, items, total, label, empty = 'Sin datos en este periodo.', note }: { title: string; items: VisitCount[]; total: number; label: (k: string) => [string, string?]; empty?: string; note?: string }) {
  const hid = useId();
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <section className="vz-card vz-rank" aria-labelledby={hid}>
      <div className="vz-card-h"><h3 id={hid}>{title}</h3>{note ? <span className="vz-small">{note}</span> : <span className="vz-small" aria-hidden="true">Visitas</span>}</div>
      {!items.length ? <p className="vz-small">{empty}</p> : (
        <ol>
          {items.map((it) => {
            const [main, sub] = label(it.key);
            const share = total ? it.n / total : 0;
            return (
              <li key={it.key}>
                <span className="vz-k"><span className="vz-name" title={it.key}>{main}</span>{sub && <span className="vz-sub">{sub}</span>}</span>
                <span className="vz-n">{nf.format(it.n)}<span className="vz-pct"> · {pctF.format(share)}</span></span>
                <span className="vz-bar" aria-hidden="true"><i style={{ width: `${Math.max(1.5, (it.n / max) * 100)}%` }} /></span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/* ---------------- Gráfica diaria (SVG propio) ---------------- */
function niceMax(v: number): number {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function DailyChart({ days }: { days: VisitDay[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  const [active, setActive] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = wrap.current; if (!el) return;
    const set = () => setW(Math.max(280, Math.round(el.clientWidth)));
    set();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(set); ro.observe(el); return () => ro.disconnect();
  }, []);

  const H = 240, M = { t: 14, r: 8, b: 30, l: 40 };
  const iw = w - M.l - M.r, ih = H - M.t - M.b;
  const n = days.length;
  const max = niceMax(Math.max(0, ...days.map((d) => Math.max(d.visits, d.sessions))));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  const col = iw / Math.max(1, n);
  const bw = Math.max(1, Math.min(28, col * 0.66));
  const x = (i: number) => M.l + col * i + col / 2;
  const y = (v: number) => M.t + ih - (v / max) * ih;
  const step = n <= 8 ? 1 : n <= 32 ? Math.ceil(n / 6) : Math.ceil(n / 7);
  const peak = days.reduce((b, d, i) => (d.visits > days[b].visits ? i : b), 0);
  const line = days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.sessions).toFixed(1)}`).join('');
  const totalV = days.reduce((a, d) => a + d.visits, 0);

  const onKey = (e: React.KeyboardEvent) => {
    const cur = active ?? n - 1;
    const next = e.key === 'ArrowRight' ? cur + 1 : e.key === 'ArrowLeft' ? cur - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : e.key === 'Escape' ? -1 : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next < 0 ? null : Math.min(n - 1, Math.max(0, next)));
  };
  const a = active !== null ? days[active] : null;
  const tipLeft = active !== null ? Math.min(Math.max(x(active), 90), w - 90) : 0;

  return (
    <div className="vz-chart" ref={wrap}>
      <svg width={w} height={H} role="img" tabIndex={0}
        aria-label={`Gráfica de visitas por día: ${nf.format(totalV)} visitas en ${n} días. Día con más visitas: ${dayLong.format(parseDay(days[peak].day))}, ${nf.format(days[peak].visits)}. Usa las flechas para recorrer los días.`}
        onKeyDown={onKey} onFocus={() => setActive((v) => v ?? n - 1)} onBlur={() => setActive(null)} onMouseLeave={() => setActive(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={w - M.r} y1={y(t)} y2={y(t)} className={t ? 'vz-grid-l' : 'vz-axis-l'} />
            <text x={M.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="vz-tick">{nf.format(t)}</text>
          </g>
        ))}
        {days.map((d, i) => (
          <rect key={d.day} x={x(i) - bw / 2} y={y(d.visits)} width={bw} height={Math.max(0, M.t + ih - y(d.visits))} rx={Math.min(2, bw / 4)} className={`vz-bar-v${active === i ? ' on' : ''}`} />
        ))}
        <path d={line} className="vz-line-s" />
        {n <= 32 && days.map((d, i) => <circle key={d.day} cx={x(i)} cy={y(d.sessions)} r={active === i ? 3.5 : 2} className="vz-dot-s" />)}
        {days[peak].visits > 0 && <circle cx={x(peak)} cy={y(days[peak].visits) - 7} r={3} className="vz-peak"><title>Día con más visitas</title></circle>}
        {days.map((d, i) => ((n - 1 - i) % step === 0 ? (
          <text key={d.day} x={x(i)} y={H - 10} textAnchor="middle" className="vz-tick">{dayShort.format(parseDay(d.day)).replace('.', '')}</text>
        ) : null))}
        {active !== null && <line x1={x(active)} x2={x(active)} y1={M.t} y2={M.t + ih} className="vz-cursor" />}
        {days.map((d, i) => <rect key={d.day} x={M.l + col * i} y={M.t} width={col} height={ih} fill="transparent" onMouseEnter={() => setActive(i)} />)}
      </svg>
      {a && (
        <div className="vz-tip" style={{ left: tipLeft }} aria-hidden="true">
          <b>{cap(dayLong.format(parseDay(a.day)))}</b>
          <span><i className="sw v" />Visitas <em>{nf.format(a.visits)}</em></span>
          <span><i className="sw s" />Sesiones <em>{nf.format(a.sessions)}</em></span>
        </div>
      )}
      <p className="se-live" aria-live="polite">{a ? `${dayLong.format(parseDay(a.day))}: ${nf.format(a.visits)} visitas, ${nf.format(a.sessions)} sesiones.` : ''}</p>
      <table className="se-live">
        <caption>Visitas y sesiones por día</caption>
        <thead><tr><th scope="col">Día</th><th scope="col">Visitas</th><th scope="col">Sesiones</th></tr></thead>
        <tbody>{days.map((d) => <tr key={d.day}><th scope="row">{dayLong.format(parseDay(d.day))}</th><td>{d.visits}</td><td>{d.sessions}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
