import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Db, Entity, load, save, reset, powerLifecycle, nameOf, holdingFraction, fmtPct, ownershipChains, capitalReconciles, totalUnits, Power, TODAY, complianceMatrix, organStatus, Light, Organ } from './data';
import { Lang, t, evLabel, stLabel, Key } from './i18n';
import { buildWorkbook, download } from './export';
import { loadTenant } from './cloud';
import { currentSession, onAuth, myWorkspaces, signOut, ARRIVED_TO_SET_PASSWORD, type Workspace } from './auth';
import Login from './Login';
import Home from './Home';
import LegalLinks from './LegalLinks';
import { extractAuto, SAMPLE_POWER, SAMPLE_CONSTITUTION, REQUIRED, CONST_REQUIRED, CONST_LABELS, ExtractionResult, DocType } from './extract';
import { PROVIDERS, providerInfo, getKey, extractWithAi, type AiSettings, type ProviderId } from './ai';
import Chart from './Chart';
import { getSettings } from './settings';
import AddEntity from './AddEntity';
import EditEntity, { deleteEntity } from './Edit';
import SettingsView from './SettingsView';
import { extractPdfText } from './pdf';
import { ocrPdf, ocrImage, buildScannedSample, type OcrResult } from './ocr';
import { convertWithDocling } from './docling';
import { Tour, Palette, tourSeen } from './Extras';
import { DEFAULT_CONTENT, type SiteContent } from './site/content';
import { loadPublished, isSiteEditor } from './site/store';
import { trackVisit } from './site/track';

// El panel del sitio se carga solo al abrir #panel (no pesa en la página pública).
const Editor = lazy(() => import('./site/Editor'));

type View = 'panel' | 'group' | 'chart' | 'powers' | 'pilot' | 'learn' | 'audit' | 'settings';
const USER = 'Usuario demo (PO)';
const COLORS = ['#236B58', '#82CCB8', '#F8A86C', '#29213B', '#A33143', '#8A520D', '#60596D'];

const Ev = ({ v, lang }: { v: string; lang: Lang }) => <span className={`chip ev-${v}`}>{evLabel(lang, v)}</span>;
const St = ({ v, lang }: { v: string; lang: Lang }) => <span className={`chip st-${v}`}>{stLabel(lang, v)}</span>;
const LIGHT: Record<Light, [string, string]> = { ok: ['En orden', 'In order'], atencion: ['Atención', 'Attention'], riesgo: ['Riesgo', 'Risk'], no_evaluado: ['No evaluado', 'Not assessed'] };
const OS: Record<string, [string, string]> = { vigente: ['Vigente', 'Current'], por_renovar: ['Por renovar', 'Renewal due'], vencido: ['Vencido', 'Expired'], indefinido: ['Sin plazo', 'No term'], no_aplica: ['No aplica', 'N/A'], revocado: ['Revocado', 'Revoked'] };

function Hint({ children, lang }: { children: ReactNode; lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="hint">
      <button className="hint-btn" aria-expanded={open} onClick={() => setOpen(!open)} aria-label={lang === 'es' ? '¿Qué es esto?' : 'What is this?'}>?</button>
      {open && <span className="hint-pop" role="note">{children}</span>}
    </span>
  );
}
const Eyebrow = ({ left, right }: { left: string; right?: string }) => <div className="eyebrow"><span>{left}</span>{right && <span>{right}</span>}</div>;

export default function App() {
  const [db, setDb] = useState<Db>(load);
  // Sesión y despacho activo. Con despacho activo los datos vienen de la nube y NO se guardan en este navegador.
  const [session, setSession] = useState<Session | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null);
  const [active, setActive] = useState<Workspace | null>(null);
  const activeRef = useRef<Workspace | null>(null);
  activeRef.current = active;
  const [loginMode, setLoginMode] = useState<null | 'password' | 'setpw'>(null);
  const [acctOpen, setAcctOpen] = useState(false);
  const [cloudErr, setCloudErr] = useState('');
  useEffect(() => {
    currentSession().then((s) => { setSession(s); if (s && ARRIVED_TO_SET_PASSWORD) setLoginMode('setpw'); }).catch(() => {});
    return onAuth((s, event) => { setSession(s); if (event === 'PASSWORD_RECOVERY') setLoginMode('setpw'); });
  }, []);
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) { setWorkspaces(null); if (activeRef.current) { setActive(null); setDb(load()); } return; }
    let alive = true;
    myWorkspaces().then((ws) => {
      if (!alive) return;
      setWorkspaces(ws);
      const keep = ws.find((w) => w.tenantId === localStorage.getItem('orbix-ws-v1')) ?? ws[0];
      if (keep) openWorkspace(keep);
    }).catch((e) => setCloudErr(String(e instanceof Error ? e.message : e)));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  const openWorkspace = (w: Workspace) => {
    setCloudErr('');
    loadTenant(w.tenantId).then((d) => { localStorage.setItem('orbix-ws-v1', w.tenantId); setActive(w); setDb(d); setEntityId(d.entities[0]?.id ?? ''); })
      .catch((e) => setCloudErr(String(e instanceof Error ? e.message : e)));
  };
  // Contenido publicado de la página de inicio: se muestran los predeterminados al instante y se cambian al llegar.
  const [site, setSite] = useState<SiteContent>(DEFAULT_CONTENT);
  useEffect(() => { let alive = true; loadPublished().then((c) => { if (alive) setSite(c); }); return () => { alive = false; }; }, []);
  // Panel del sitio: …/#panel. El enlace en el menú de cuenta solo aparece para editoras del sitio.
  const [panel, setPanel] = useState(() => window.location.hash === '#panel');
  useEffect(() => { const h = () => setPanel(window.location.hash === '#panel'); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  const [siteEditor, setSiteEditor] = useState(false);
  useEffect(() => { if (!userId) { setSiteEditor(false); return; } let alive = true; isSiteEditor().then((v) => { if (alive) setSiteEditor(v); }); return () => { alive = false; }; }, [userId]);
  const exitPanel = () => { history.replaceState(null, '', window.location.pathname + window.location.search); setPanel(false); window.scrollTo({ top: 0 }); };
  const leave = async () => { setAcctOpen(false); await signOut(); setSession(null); };
  const [lang, setLang] = useState<Lang>(() => getSettings().defaultLang);
  const [view, setView] = useState<View>('panel');
  const [entityId, setEntityId] = useState('E1');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  // Página de inicio: se muestra al llegar; dentro de la misma sesión del navegador ya no se repite.
  // Enlace directo a la demo: …/#demo salta el inicio.
  const [home, setHome] = useState(() => { if (window.location.hash === '#demo') return false; try { return sessionStorage.getItem('orbix-entered') !== '1'; } catch { return true; } });
  const enter = (withTour: boolean) => { try { sessionStorage.setItem('orbix-entered', '1'); } catch { /* ignore */ } setHome(false); window.scrollTo({ top: 0 }); if (withTour && !tourSeen()) setTouring(true); };
  const [touring, setTouring] = useState(false);
  // Métricas de visitas sin cookies (src/site/track.ts): inicio y entrada a la demo; nunca el panel ni al equipo con sesión.
  useEffect(() => { if (!panel) trackVisit(home ? '/' : '/demo', { signedIn: !!session }); }, [panel, home, session]);
  const [palette, setPalette] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  useEffect(() => { if (!active) save(db); }, [db, active]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [view, entityId]);
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const who = session?.user.email ?? USER;
  const log = (action: string) => setDb((d) => ({ ...d, audit: [{ at: new Date().toISOString(), who, action }, ...d.audit] }));
  const open = (id: string) => { setEntityId(id); setView('panel'); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const nav: [View, string][] = [['panel', tx('Ficha viva', 'Live record')], ['group', tx('Matriz del grupo', 'Group matrix')], ['chart', 'Corporate Chart'], ['powers', tx('Poderes', 'Powers')], ['pilot', tx('Lector IA', 'AI reader')], ['learn', tx('Aprende', 'Learn')], ['audit', tx('Bitácora', 'Audit log')], ['settings', tx('Ajustes', 'Settings')]];
  const doExport = () => { download(`orbix-corporate-chart-${TODAY}-${lang}.xls`, buildWorkbook(db, lang), 'application/vnd.ms-excel'); log(tx('Exportación Corporate Chart (Excel)', 'Corporate Chart export (Excel)')); };

  const loginModal = loginMode && <Login lang={lang} initialMode={loginMode} onClose={() => setLoginMode(null)} onDone={() => { setLoginMode(null); enter(false); }} />;
  if (panel) return <Suspense fallback={<p className="se-note" role="status" style={{ padding: 24 }}>Cargando el panel del sitio…</p>}><Editor initialLang={lang} published={site} onExit={exitPanel} onPublished={setSite} /></Suspense>;
  if (home) return <>
    <Home lang={lang} setLang={setLang} content={site} signedIn={!!session} onDemo={() => enter(!session)} onLogin={() => setLoginMode('password')} onSignedIn={() => enter(false)} />
    {loginModal}
  </>;

  return (
    <div className="app">
      <header className="top">
        <button className="logo-btn" onClick={() => { setHome(true); try { sessionStorage.removeItem('orbix-entered'); } catch { /* ignore */ } window.scrollTo({ top: 0 }); }} title={tx('Ir al inicio', 'Go to home')}><img src="/brand/orbix-logo-primary.svg" alt="Orbix by Casiopea — inicio" className="logo" /></button>
        <nav className="topnav" aria-label="Navegación">
          {nav.map(([v, label]) => <button key={v} className={`tn ${view === v ? 'on' : ''}`} aria-current={view === v ? 'page' : undefined} onClick={() => setView(v)}>{label}</button>)}
        </nav>
        <div className="top-actions">
          <button className="kbar" onClick={() => setPalette(true)} title={tx('Buscar (⌘K)', 'Search (⌘K)')}><span>{tx('Buscar', 'Search')}</span><kbd>⌘K</kbd></button>
          <button className="lang" onClick={() => setTouring(true)}>{tx('Recorrido', 'Tour')}</button>
          <button className="lang" onClick={() => setLang(lang === 'es' ? 'en' : 'es')}>{lang === 'es' ? 'English' : 'Español'}</button>
          <button className="btn-s" onClick={doExport}>{tx('Exportar Excel', 'Export Excel')}</button>
          {session
            ? <div className="acct-wrap">
                <button className="acct" aria-haspopup="menu" aria-expanded={acctOpen} onClick={() => setAcctOpen(!acctOpen)} title={session.user.email ?? ''}>
                  <span className="acct-ini" aria-hidden="true">{(session.user.email ?? '?').slice(0, 1).toUpperCase()}</span><span className="acct-name">{active?.name ?? tx('Mi cuenta', 'My account')}</span>
                </button>
                {acctOpen && <div className="acct-menu" role="menu">
                  <p className="acct-mail">{session.user.email}</p>
                  {active && <p className="acct-role">{tx('Rol', 'Role')}: {active.role}</p>}
                  {(workspaces?.length ?? 0) > 1 && workspaces!.map((w) => <button key={w.tenantId} role="menuitem" className={w.tenantId === active?.tenantId ? 'on' : ''} onClick={() => { setAcctOpen(false); openWorkspace(w); }}>{w.name}</button>)}
                  {siteEditor && <button role="menuitem" onClick={() => { setAcctOpen(false); window.location.hash = 'panel'; }}>{tx('Panel del sitio', 'Site panel')}</button>}
                  <button role="menuitem" onClick={() => { setAcctOpen(false); setLoginMode('setpw'); }}>{tx('Cambiar contraseña', 'Change password')}</button>
                  <button role="menuitem" onClick={leave}>{tx('Cerrar sesión', 'Sign out')}</button>
                </div>}
              </div>
            : <button className="btn-o" onClick={() => setLoginMode('password')}>{tx('Entrar', 'Sign in')}</button>}
        </div>
      </header>
      {session && active && <div className="ws-bar" role="status">{tx('Despacho', 'Firm')}: <b>{active.name}</b> · {tx('Los cambios todavía no se guardan en la nube: es el siguiente paso del desarrollo.', 'Changes are not saved to the cloud yet: that is the next development step.')}</div>}
      {session && workspaces && !workspaces.length && <div className="ws-bar warn" role="status">{tx('Tu cuenta aún no pertenece a ningún despacho. Pide acceso a quien lo administra. Mientras tanto ves la demo.', 'Your account is not in any firm yet. Ask your administrator. Meanwhile you see the demo.')}</div>}
      {cloudErr && <div className="ws-bar warn" role="alert">{cloudErr}</div>}
      <main className="main" key={view}>
        {view === 'panel' && <Panel db={db} lang={lang} id={entityId} setId={setEntityId} go={setView} onAdd={() => setAdding(true)} onEdit={() => setEditing(true)} />}
        {view === 'group' && <Group db={db} lang={lang} open={open} />}
        {view === 'chart' && <><Eyebrow left={tx('Corporate Chart', 'Corporate Chart')} right={tx('Corte al ', 'As of ') + TODAY} /><h1 className="display">{tx('El grupo, ', 'The group, ')}<em>{tx('de un vistazo', 'at a glance')}<span className="dot" /></em></h1><p className="lead">{tx('El organigrama reúne, en una sola vista, quién es dueño de cada sociedad y la información esencial de cada una: su capital, quién la administra y hasta cuándo, quién la vigila, quién la representa, quién es su beneficiario controlador y cómo va su cumplimiento. En la segunda pestaña se explica, paso a paso, cómo se identifica al beneficiario controlador.', 'One view of who owns each company plus its essentials: capital, management and term, oversight, representatives, beneficial owner and compliance. The second tab explains, step by step, how the beneficial owner is identified.')}</p><div className="row" style={{ marginBottom: 14 }}><button className="btn-o" onClick={() => setAdding(true)}>+ {tx('Agregar sociedad', 'Add company')}</button></div><Chart db={db} lang={lang} onOpen={open} /></>}
        {view === 'powers' && <PowersView db={db} lang={lang} onDelete={(id) => { const p = db.powers.find((x) => x.id === id); setDb((d) => ({ ...d, powers: d.powers.filter((x) => x.id !== id) })); log(`${tx('Poder eliminado', 'Power deleted')}: ${p?.instrument ?? id} (${p?.grantee ?? ''})`); }} onEdit={(entityId) => { setEntityId(entityId); setEditing(true); }} />}
        {view === 'pilot' && <Pilot db={db} lang={lang} onAddPower={(p, m) => { setDb((d) => ({ ...d, powers: [...d.powers, p] })); log(m); }} onAddEntity={(e, m) => { setDb((d) => ({ ...d, entities: [...d.entities, e] })); log(m); }} log={log} open={open} goSettings={() => setView('settings')} />}
        {view === 'settings' && <SettingsView db={db} setDb={(d) => { setDb(d); if (!d.entities.find((x) => x.id === entityId)) setEntityId(d.entities[0]?.id ?? ''); }} lang={lang} log={log} />}
        {view === 'learn' && <Learn lang={lang} />}
        {view === 'audit' && <Audit db={db} lang={lang} />}
        {editing && db.entities.some((x) => x.id === entityId) && <EditEntity db={db} entityId={entityId} lang={lang} onClose={() => setEditing(false)} onSave={(d, m) => { setDb({ ...d, audit: m ? [{ at: new Date().toISOString(), who, action: m }, ...d.audit] : d.audit }); setEditing(false); }} onDelete={() => { const n = db.entities.find((x) => x.id === entityId)?.name ?? ''; const d = deleteEntity(db, entityId); setDb({ ...d, audit: [{ at: new Date().toISOString(), who, action: `${tx('Sociedad eliminada', 'Company deleted')}: ${n}` }, ...d.audit] }); setEditing(false); setEntityId(d.entities[0]?.id ?? ''); }} />}
        {adding && <AddEntity db={db} lang={lang} onClose={() => setAdding(false)} onRead={() => { setAdding(false); setView('pilot'); }} onSave={(e, ps, hs, m) => { setDb((d) => ({ ...d, entities: [...d.entities, e], parties: [...d.parties, ...ps], holdings: [...d.holdings, ...hs] })); log(m); setAdding(false); open(e.id); }} />}
      </main>
      {touring && <Tour lang={lang} go={setView} onClose={() => setTouring(false)} />}
      {loginModal}
      {palette && <Palette db={db} lang={lang} nav={nav} go={setView} open={open} onClose={() => setPalette(false)} />}
      <footer className="foot">
        <span>{active ? tx('Datos del despacho · reglas normativas inactivas hasta validación jurídica (D02)', 'Firm data · regulatory rules inactive until legal validation (D02)') : tx('Datos sintéticos · demo pública · reglas normativas inactivas hasta validación jurídica (D02)', 'Synthetic data · public demo · regulatory rules inactive until legal validation (D02)')}</span>
        {!active && <button className="link" onClick={() => { setDb(reset()); setView('panel'); setEntityId('E1'); }}>{tx('Restablecer demo', 'Reset demo')}</button>}
        <LegalLinks lang={lang} className="foot-legal" />
      </footer>
    </div>
  );
}

// ---------------- Ficha viva (estilo editorial) ----------------
const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (d: string, lang: Lang) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d || '—'; const [y, m, dd] = d.split('-').map(Number); return lang === 'es' ? `${dd} de ${MONTHS_ES[m - 1]} de ${y}` : `${MONTHS_EN[m - 1]} ${dd}, ${y}`; };

function Sec({ n, title, hint, lang, children, aside }: { n: string; title: string; hint?: string; lang: Lang; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="ed-sec">
      <header className="ed-h"><span className="ed-n">{n}</span><h2>{title}{hint && <Hint lang={lang}>{hint}</Hint>}</h2>{aside}</header>
      {children}
    </section>
  );
}

function Panel({ db, lang, id, setId, go, onAdd, onEdit }: { db: Db; lang: Lang; id: string; setId: (s: string) => void; go: (v: View) => void; onAdd: () => void; onEdit: () => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const e0 = db.entities.find((x) => x.id === id) ?? db.entities[0];
  if (!e0) return <><Eyebrow left={tx('Ficha viva', 'Live record')} /><h1 className="display">{tx('Aún no hay ', 'No ')}<em>{tx('sociedades', 'companies yet')}<span className="dot" /></em></h1><p className="lead">{tx('Agregue la primera sociedad con el formulario guiado o leyendo su escritura o póliza constitutiva.', 'Add the first company.')}</p><div className="cta-row"><button className="btn-s" onClick={onAdd}>+ {tx('Agregar sociedad', 'Add company')}</button><button className="btn-o" onClick={() => go('settings')}>{tx('Restaurar un respaldo', 'Restore a backup')}</button></div></>;
  const e = e0;
  const matrix = complianceMatrix(db, e);
  const okN = matrix.filter((r) => r.light === 'ok').length;
  const evaluated = matrix.filter((r) => r.light !== 'no_evaluado').length;
  const attention = matrix.filter((r) => r.light === 'riesgo' || r.light === 'atencion');
  const holdings = db.holdings.filter((h) => h.ownedId === e.id);
  const powers = db.powers.filter((p) => p.entityId === e.id);
  const formMatch = e.name.match(/^(.*?),\s*(.+)$/);
  const fa = e.attestation; const fnum = fa.number && fa.number !== '—' ? ` ${fa.number}` : ''; const fplace = fa.place && fa.place !== '—' ? tx(` de ${fa.place}`, `, ${fa.place}`) : '';
  const fed = fa.kind === 'notario' ? tx(`Notario Público${fnum}${fplace}`, `Notary Public${fnum}${fplace}`) : fa.kind === 'corredor' ? `Corredor Público${fnum}${fplace}` : fa.place;
  const instr = e.attestation.instrumentType === 'poliza' ? tx('póliza', 'póliza') : e.attestation.instrumentType === 'escritura' ? tx('escritura', 'deed') : tx('instrumento', 'instrument');
  return (
    <>
      <Eyebrow left={tx('Ficha viva', 'Live record')} right={`${tx('Al', 'As of')} ${longDate(TODAY, lang)}`} />
      <div className="tabs" role="tablist" aria-label={tx('Sociedades', 'Companies')}>
        {db.entities.map((x) => <button key={x.id} role="tab" aria-selected={x.id === e.id} className={`tab ${x.id === e.id ? 'on' : ''}`} onClick={() => setId(x.id)}>{x.name.split(',')[0]}</button>)}
        <button className="tab add" onClick={onAdd}>+ {tx('Agregar sociedad', 'Add company')}</button>
      </div>

      <header className="ed-hero">
        <div className="hero-tools"><button className="btn-o small-btn" onClick={onEdit}>{tx('Editar o quitar información', 'Edit or remove information')}</button></div>
        <h1 className="display">{formMatch ? <>{formMatch[1]}, <em>{formMatch[2]}<span className="dot" /></em></> : e.name}</h1>
        <p className="lead">
          {tx('Constituida el', 'Incorporated on')} {longDate(e.incorporated, lang)} {tx('ante', 'before')} {fed}{e.attestation.kind !== 'extranjero' && <>, {tx('mediante', 'by')} {instr} {e.attestation.instrumentNo}</>}.{e.object && e.object !== '—' ? ` ${e.object}.` : ''}
        </p>
        <p className="summary">
          {tx('Hoy tiene', 'Today it has')} <b>{okN} {tx('de', 'of')} {evaluated}</b> {tx('temas evaluados en orden', 'assessed areas in order')}{attention.length ? <>{tx('. Conviene revisar: ', '. Worth reviewing: ')}{attention.map((a, i) => <span key={i}>{i ? ', ' : ''}<span className={`tx-${a.light}`}>{a.area.toLowerCase()}</span></span>)}.</> : '.'}
        </p>
        <div className="segline" aria-hidden="true">{matrix.map((r, i) => <span key={i} className={`seg s-${r.light}`} title={r.area} />)}</div>
      </header>

      <Sec n="01" title={tx('Qué hay que atender', 'What needs attention')} lang={lang} hint={tx('Verde: en orden. Ámbar: requiere atención. Rojo: riesgo. Gris: sin evaluar. La falta de evidencia no prueba un incumplimiento; las reglas aún no tienen validación jurídica.', 'Green ok, amber attention, red risk, grey not assessed. Missing evidence does not prove non-compliance.')}>
        <table className="ed-table">
          <thead><tr><th>{tx('Tema', 'Area')}</th><th>{tx('Estado', 'Status')}</th><th>{tx('Qué encontramos', 'What we found')}</th><th>{tx('Siguiente paso', 'Next step')}</th></tr></thead>
          <tbody>{[...matrix].sort((a, b) => ['riesgo', 'atencion', 'ok', 'no_evaluado'].indexOf(a.light) - ['riesgo', 'atencion', 'ok', 'no_evaluado'].indexOf(b.light)).map((r, i) => (
            <tr key={i}><td className="strong">{r.area}</td><td><span className={`st-dot d-${r.light}`} />{LIGHT[r.light][lang === 'es' ? 0 : 1]}</td><td>{r.detail}</td><td className="next">{r.action === '—' ? <span className="muted">—</span> : r.action}</td></tr>))}</tbody>
        </table>
      </Sec>

      <Sec n="02" title={tx('La sociedad', 'The company')} lang={lang}>
        <dl className="ed-dl">
          <Fact k={tx('Duración', 'Duration')} v={e.duration} />
          <Fact k={tx('Domicilio social', 'Registered domicile')} v={e.domicile} hint={tx('Lo fijan los estatutos; puede ser distinto del domicilio fiscal ante el SAT.', 'Set in the bylaws; may differ from the tax domicile.')} lang={lang} />
          <Fact k={tx('Domicilio fiscal', 'Tax domicile')} v={e.domicileFiscal} />
          <Fact k={tx('Objeto según estatutos', 'Purpose per bylaws')} v={e.object} />
          <Fact k={tx('Actividades ante el SAT', 'Activities registered with SAT')} v={e.satActivities.length ? e.satActivities.map((a) => `${a.activity} (${a.pct}%)`).join('; ') : '—'} extra={<span className={`tx-${e.objectMatch === 'coincide' ? 'ok' : e.objectMatch === 'difiere' ? 'atencion' : 'no_evaluado'}`}>— {e.objectMatch === 'coincide' ? tx('coinciden con el objeto', 'match the purpose') : e.objectMatch === 'difiere' ? tx('no coinciden con el objeto', 'do not match the purpose') : tx('sin comparar', 'not compared')}</span>} />
          <Fact k={tx('Sucursales', 'Branches')} v={e.branches.length ? e.branches.map((b) => `${b.name}, ${b.address}`).join('; ') : tx('Ninguna registrada', 'None recorded')} />
          <Fact k={tx('Extranjeros', 'Foreigners')} v={e.foreignClause === 'admision' ? tx('Cláusula de admisión', 'Admission clause') : e.foreignClause === 'exclusion' ? tx('Cláusula de exclusión', 'Exclusion clause') : tx('No determinado', 'Undetermined')} hint={tx('Exclusión: no puede haber socios extranjeros. Admisión: sí puede, y se les considera nacionales respecto de sus acciones (pendiente validación D02).', 'Exclusion: no foreign shareholders. Admission: allowed (pending D02).')} lang={lang} />
          <Fact k={tx('Registro', 'Registry')} v={e.registry} />
        </dl>
      </Sec>

      <Sec n="03" title={tx('Cómo está integrado el capital', 'How the capital is held')} lang={lang} hint={tx('Porcentajes con precisión completa por acciones o partes sociales; el redondeo es solo visual.', 'Full-precision percentages; rounding is display-only.')}
        aside={<span className="small muted">{capitalReconciles(db, e).ok ? tx('Capital conciliado', 'Capital reconciled') : tx('Capital no conciliado', 'Capital not reconciled')} · {totalUnits(e).toLocaleString('es-MX')} {tx('unidades', 'units')}</span>}>
        <div className="capbar" role="img" aria-label={tx('Distribución del capital', 'Capital distribution')}>{holdings.map((h, i) => <div key={h.id} style={{ width: `${holdingFraction(db, h) * 100}%`, background: COLORS[i % COLORS.length] }} />)}</div>
        <table className="ed-table">
          <thead><tr><th>{tx('Accionista / socio', 'Shareholder')}</th><th>{tx('Clase', 'Class')}</th><th className="num">{tx('Unidades', 'Units')}</th><th className="num">%</th><th>{tx('Evidencia', 'Evidence')}</th></tr></thead>
          <tbody>{holdings.map((h, i) => <tr key={h.id}><td className="strong"><span className="sw" style={{ background: COLORS[i % COLORS.length] }} /> {nameOf(db, h.ownerId)}</td><td>{h.cls}</td><td className="num">{h.units.toLocaleString('es-MX')}</td><td className="num strong">{fmtPct(holdingFraction(db, h))}</td><td>{evLabel(lang, h.evidence)}{h.note ? ` · ${h.note}` : ''}</td></tr>)}
            {!holdings.length && <tr><td colSpan={5} className="muted">{tx('Sin accionistas registrados', 'No shareholders recorded')}</td></tr>}</tbody>
        </table>
        <p className="small muted">{e.classes.map((c) => `${c.kind === 'fijo' ? tx('Fijo', 'Fixed') : tx('Variable', 'Variable')}: ${tx('clase', 'class')} ${c.cls}, ${c.units.toLocaleString('es-MX')} × $${c.nominal} = $${(c.units * Number(c.nominal)).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`).join(' · ')}</p>
      </Sec>

      <Sec n="04" title={tx('Gobierno', 'Governance')} lang={lang}>
        <div className="ed-cols">
          <OrganBlock o={e.board} title={tx('Administración', 'Management')} lang={lang} hint={tx('Colegiada: decide como cuerpo en sesión. Individual: una sola persona. Mancomunada: deben firmar juntos. La renovación se calcula con el plazo de los estatutos.', 'Collegiate, individual or joint. Renewal from bylaws term.')} />
          <OrganBlock o={e.oversight} title={tx('Vigilancia', 'Oversight')} lang={lang} hint={tx('S.A.: comisario. S.A.P.I.: puede ser un comité de auditoría. S. de R.L.: opcional (pendiente D02).', 'S.A.: comisario; S.A.P.I.: audit committee; S. de R.L.: optional.')} />
        </div>
      </Sec>

      <Sec n="05" title={tx('Quién puede actuar por la sociedad', 'Who can act for the company')} lang={lang}>
        <table className="ed-table">
          <thead><tr><th>{tx('Persona', 'Person')}</th><th>{tx('Cargo o poder', 'Role or power')}</th><th>{tx('Desde / instrumento', 'Since / instrument')}</th><th>{tx('Estatus', 'Status')}</th></tr></thead>
          <tbody>
            {e.officers.map((o, i) => <tr key={'o' + i}><td className="strong">{o.name}</td><td>{o.role}</td><td>{o.since} · {o.basis}</td><td><span className={`st-dot d-${o.status === 'vigente' ? 'ok' : o.status === 'vencido' ? 'riesgo' : 'atencion'}`} />{OS[o.status][lang === 'es' ? 0 : 1]}</td></tr>)}
            {powers.map((p) => { const s = powerLifecycle(p); return <tr key={p.id}><td className="strong">{p.grantee}</td><td>{tx('Apoderado', 'Attorney')}: {p.faculties.join(', ').toLowerCase()} ({p.exercise === 'mancomunada' ? tx('mancomunado', 'joint') : tx('individual', 'individual')})</td><td>{p.date} · {p.instrument}</td><td><span className={`st-dot d-${s === 'vigente' ? 'ok' : s === 'vencido' ? 'riesgo' : s === 'por_vencer' ? 'atencion' : 'no_evaluado'}`} />{stLabel(lang, s)}{p.validTo ? ` · ${p.validTo}` : ''}</td></tr>; })}
            {!e.officers.length && !powers.length && <tr><td colSpan={4} className="muted">{tx('Sin registros', 'No records')}</td></tr>}
          </tbody>
        </table>
      </Sec>

      <BcBlock db={db} e={e} lang={lang} />

      <Sec n="07" title={tx('Asambleas y avisos', 'Meetings and notices')} lang={lang} hint={tx('Los avisos se muestran como no evaluados: el motor normativo está inactivo hasta que una persona abogada valide fuente, plazo y criterio.', 'Notices shown as not assessed until legal validation.')}>
        <div className="ed-cols">
          <ul className="ed-list">{db.meetings.filter((m) => m.entityId === e.id).map((m) => <li key={m.id}><span className="muted small">{m.date ? longDate(m.date, lang) : tx('Sin fecha', 'No date')}</span><b>{m.kind}</b> {tx('· ejercicio', '· FY')} {m.fiscalYear}<span className="small">{m.resolutions}</span>{m.gap && <span className="small tx-atencion">{m.gap}</span>}</li>)}</ul>
          <ul className="ed-list">{db.obligations.filter((o) => o.entityId === e.id).map((o) => <li key={o.id}><b>{o.regime}</b><span className="small muted">{o.authority} · {stLabel(lang, o.state)} · {tx('evidencia', 'evidence')}: {evLabel(lang, o.evidence).toLowerCase()}</span></li>)}</ul>
        </div>
      </Sec>
      <div className="cta-row"><button className="btn-s" onClick={onEdit}>{tx('Editar esta ficha', 'Edit this record')}</button><button className="btn-o" onClick={() => go('pilot')}>{tx('Leer un documento', 'Read a document')}</button><button className="btn-o" onClick={() => go('chart')}>{tx('Ver en el mapa del grupo', 'See on the group map')}</button></div>
    </>
  );
}

function Fact({ k, v, extra, hint, lang }: { k: string; v: string; extra?: ReactNode; hint?: string; lang?: Lang }) {
  return <div className="fact"><dt>{k}{hint && lang && <Hint lang={lang}>{hint}</Hint>}</dt><dd>{v} {extra}</dd></div>;
}

function OrganBlock({ o, title, lang, hint }: { o: Organ; title: string; lang: Lang; hint: string }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const s = organStatus(o);
  const days = s.renewal ? Math.round((Date.parse(s.renewal) - Date.parse(TODAY)) / 86400000) : null;
  const act = { individual: tx('individual', 'individually'), colegiada: tx('colegiada', 'as a collegiate body'), mancomunada: tx('mancomunada', 'jointly'), no_aplica: '' }[o.actuation];
  return (
    <div className="organ">
      <div className="eyebrow-s">{title}<Hint lang={lang}>{hint}</Hint></div>
      <div className="organ-type">{o.type}</div>
      {o.actuation !== 'no_aplica' ? <p className="small">{tx('Actúa en forma', 'Acts')} <b>{act}</b>{o.appointed && <>, {tx('nombrado el', 'appointed on')} {longDate(o.appointed, lang)}</>}. {s.renewal ? <span className={`tx-${s.status === 'vencido' ? 'riesgo' : s.status === 'por_renovar' ? 'atencion' : 'ok'}`}>{days! < 0 ? tx(`Debió renovarse el ${longDate(s.renewal, lang)} (hace ${-days!} días).`, `Renewal was due ${longDate(s.renewal, lang)} (${-days!} days ago).`) : tx(`Se renueva el ${longDate(s.renewal, lang)} (en ${days} días).`, `Renews on ${longDate(s.renewal, lang)} (in ${days} days).`)}</span> : tx('Sin plazo fijo.', 'No fixed term.')}</p> : <p className="small muted">{o.note}</p>}
      {o.members.length > 0 && <ul className="ed-members">{o.members.map((m, i) => <li key={i}><span>{m.name}</span><span className="muted">{m.role}</span></li>)}</ul>}
      {o.note && o.actuation !== 'no_aplica' && <p className="small muted">{o.note}</p>}
    </div>
  );
}

function BcBlock({ db, e, lang }: { db: Db; e: Entity; lang: Lang }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const [th, setTh] = useState(getSettings().bcThreshold);
  const persons = new Map<string, number>();
  ownershipChains(db, e.id).forEach((c) => { const top = c.path[c.path.length - 1]; if (!c.cyclic && db.parties.find((p) => p.id === top && p.kind === 'persona')) persons.set(top, (persons.get(top) ?? 0) + c.fraction); });
  const cand = [...persons.entries()].filter(([, f]) => f * 100 >= th).sort((a, b) => b[1] - a[1]);
  const incomplete = ownershipChains(db, e.id).some((c) => db.parties.find((p) => p.id === c.path[c.path.length - 1])?.kind === 'externa');
  return (
    <Sec n="06" title={tx('Beneficiario controlador', 'Beneficial owner')} lang={lang} hint={tx('Se distingue lo registrado con evidencia de lo que sugiere la cadena de propiedad. Nunca se presume por quien administra. Umbral y criterios pendientes de validación jurídica (D02).', 'Recorded vs indicative. Never presumed from directors. Pending D02.')}>
      <div className="ed-cols">
        <div>
          <div className="eyebrow-s">{tx('En el expediente', 'On file')}</div>
          {e.bc.length ? <ul className="ed-list">{e.bc.map((b, i) => <li key={i}><b>{b.name}</b><span className="small">{b.basis} · {b.pct}</span><span className="small muted">{tx('Evidencia', 'Evidence')}: {evLabel(lang, b.evidence).toLowerCase()}</span></li>)}</ul> : <p className="tx-riesgo">{tx('No hay beneficiario controlador identificado en el expediente.', 'No beneficial owner on file.')}</p>}
        </div>
        <div>
          <div className="eyebrow-s">{tx('Lo que sugiere la cadena', 'What the chain suggests')}</div>
          <label className="small range">{tx('Mostrar personas con al menos', 'Show individuals with at least')} <input type="range" min={5} max={50} value={th} onChange={(ev) => setTh(Number(ev.target.value))} /> <b>{th}%</b></label>
          <ul className="ed-list">{cand.map(([id, f]) => <li key={id}><b>{nameOf(db, id)}</b><span className="small">{fmtPct(f)} {tx('de forma indirecta', 'indirectly')}</span></li>)}{!cand.length && <li className="small muted">{tx('Ninguna persona llega a ese umbral con una cadena completa.', 'No individual reaches that threshold.')}</li>}</ul>
          {incomplete && <p className="small tx-atencion">{tx('Parte del capital está en manos de un tercero no tipificado: esa cadena está incompleta.', 'Part of the capital is held by an untyped third party: incomplete chain.')}</p>}
        </div>
      </div>
    </Sec>
  );
}

// ---------------- Matriz del grupo ----------------
function Group({ db, lang, open }: { db: Db; lang: Lang; open: (id: string) => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const rows = db.entities.map((e) => ({ e, m: complianceMatrix(db, e) }));
  const areas = [...new Set(rows.flatMap((r) => r.m.map((x) => x.area.replace(/\s\d{4}$/, ''))))];
  const lc = db.powers.map((p) => powerLifecycle(p));
  const alerts = rows.flatMap(({ e, m }) => m.filter((x) => x.light === 'riesgo').map((x) => ({ e, x })));
  return (
    <>
      <Eyebrow left={tx('MATRIZ DE CUMPLIMIENTO DEL GRUPO', 'GROUP COMPLIANCE MATRIX')} right={`${db.entities.length} ${tx('SOCIEDADES', 'COMPANIES')}`} />
      <h1 className="display">{tx('Todo el grupo, ', 'The whole group, ')}<em>{tx('de un vistazo', 'at a glance')}<span className="dot" /></em></h1>
      <div className="kpis">
        {[[db.entities.length, tx('Sociedades', 'Companies')], [lc.filter((s) => s === 'vigente').length, tx('Poderes vigentes', 'Active powers')], [lc.filter((s) => s === 'por_vencer').length, tx('Poderes por vencer', 'Expiring powers')], [lc.filter((s) => s === 'vencido').length, tx('Poderes vencidos', 'Expired powers')], [alerts.length, tx('Alertas de riesgo', 'Risk alerts')]].map(([v, l], i) => <div key={i} className="kpi"><span className="kpi-v">{v}</span><span className="kpi-l">{l}</span></div>)}
      </div>
      <section className="card">
        <table className="gm"><thead><tr><th>{tx('Sociedad', 'Company')}</th>{areas.map((a) => <th key={a}><span>{a}</span></th>)}</tr></thead>
          <tbody>{rows.map(({ e, m }) => <tr key={e.id}><th scope="row"><button className="link" onClick={() => open(e.id)}>{e.name.split(',')[0]}</button><div className="small muted">{e.form}</div></th>{areas.map((a) => { const c = m.find((x) => x.area.replace(/\s\d{4}$/, '') === a); return <td key={a}>{c ? <button className={`cell c-${c.light}`} title={`${c.detail}${c.action !== '—' ? ' → ' + c.action : ''}`} onClick={() => open(e.id)} aria-label={`${e.name}: ${a} — ${LIGHT[c.light][0]}`}>{LIGHT[c.light][lang === 'es' ? 0 : 1]}</button> : <span className="muted">·</span>}</td>; })}</tr>)}</tbody></table>
        <p className="small muted">{tx('Clic en una celda para abrir la ficha viva. Matriz indicativa: reglas sin validación jurídica.', 'Click a cell to open the live record. Indicative matrix.')}</p>
      </section>
      {alerts.length > 0 && <section className="card"><h2>{tx('Riesgos a atender primero', 'Risks to address first')}</h2><ul className="alerts">{alerts.map(({ e, x }, i) => <li key={i}><button className="link" onClick={() => open(e.id)}><b>{e.name.split(',')[0]}</b> — {x.area}: {x.detail} → {x.action}</button></li>)}</ul></section>}
    </>
  );
}

// ---------------- Poderes ----------------
function PowersView({ db, lang, onDelete, onEdit }: { db: Db; lang: Lang; onDelete: (id: string) => void; onEdit: (entityId: string) => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const [f, setF] = useState('todos');
  const states = ['todos', 'vigente', 'por_vencer', 'vencido', 'revocado'];
  const list = db.powers.filter((p) => f === 'todos' || powerLifecycle(p) === f);
  return (
    <>
      <Eyebrow left={tx('RELACIÓN DE PODERES', 'POWERS OF ATTORNEY REGISTER')} right={`${db.powers.length} ${tx('REGISTROS', 'RECORDS')}`} />
      <h1 className="display">{tx('Quién puede firmar, ', 'Who can sign, ')}<em>{tx('y hasta cuándo', 'and until when')}<span className="dot" /></em></h1>
      <div className="filters" role="group">{states.map((s) => { const n = s === 'todos' ? db.powers.length : db.powers.filter((p) => powerLifecycle(p) === s).length; return <button key={s} className={`pick ${f === s ? 'on' : ''}`} aria-pressed={f === s} onClick={() => setF(s)}>{s === 'todos' ? tx('Todos', 'All') : stLabel(lang, s)} ({n})</button>; })}</div>
      <section className="card"><PowersTable db={db} lang={lang} powers={list} onDelete={onDelete} onEdit={onEdit} /></section>
    </>
  );
}

function PowersTable({ db, lang, powers, onDelete, onEdit }: { db: Db; lang: Lang; powers: Power[]; onDelete?: (id: string) => void; onEdit?: (entityId: string) => void }) {
  const L = (k: Key) => t(lang, k);
  const [del, setDel] = useState('');
  return (
    <table className="tbl"><thead><tr><th>{L('name')}</th><th>{L('instrument')}</th><th>{L('date')}</th><th>{L('notary')}</th><th>{L('grantee')}</th><th>{L('faculties')}</th><th>{L('limits')}</th><th>{L('exercise')}</th><th>{L('validTo')}</th><th>{L('status')}</th><th>{L('evidence')}</th><th>{L('source')}</th>{onDelete && <th></th>}</tr></thead>
      <tbody>{powers.map((p) => <tr key={p.id} title={p.citations ? Object.entries(p.citations).map(([k, v]) => `${k}: ${v}`).join('\n') : ''}><td>{nameOf(db, p.entityId).split(',')[0]}</td><td>{p.instrument}</td><td>{p.date}</td><td className="small">{p.notary}</td><td>{p.grantee}</td><td>{p.faculties.join('; ')}</td><td>{p.limits}</td><td>{stLabel(lang, p.exercise)}</td><td>{p.validTo ?? 'Indefinida'}</td><td><St v={powerLifecycle(p)} lang={lang} /></td><td><Ev v={p.evidence} lang={lang} /></td><td>{stLabel(lang, p.source)}</td>{onDelete && <td className="nowrap">{del === p.id ? <><button className="btn-danger" onClick={() => { onDelete(p.id); setDel(''); }}>{lang === 'es' ? 'Sí, quitar' : 'Yes'}</button> <button className="link" onClick={() => setDel('')}>No</button></> : <><button className="link" onClick={() => onEdit?.(p.entityId)}>{lang === 'es' ? 'Editar' : 'Edit'}</button> · <button className="link danger" onClick={() => setDel(p.id)}>{lang === 'es' ? 'Quitar' : 'Remove'}</button></>}</td>}</tr>)}</tbody></table>
  );
}

// ---------------- Lector IA ----------------
function Pilot({ db, lang, onAddPower, onAddEntity, log, open, goSettings }: { db: Db; lang: Lang; onAddPower: (p: Power, msg: string) => void; onAddEntity: (e: Entity, msg: string) => void; log: (a: string) => void; open: (id: string) => void; goSettings: () => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const L = (k: Key) => t(lang, k);
  const [text, setText] = useState('');
  const [pdfMsg, setPdfMsg] = useState('');
  const [ocrPct, setOcrPct] = useState<number | null>(null);
  const [lastPdf, setLastPdf] = useState<{ name: string; buf: ArrayBuffer } | null>(null);
  const [forced, setForced] = useState<'' | DocType>('');
  const st0 = getSettings();
  const [ai, setAi] = useState<AiSettings>({ provider: st0.aiProvider, model: st0.aiModel || providerInfo(st0.aiProvider).defaultModel, baseUrl: st0.aiBaseUrl, keyStore: st0.aiKeyStore });
  const [consent, setConsent] = useState(false);
  const [res, setRes] = useState<ExtractionResult | null>(null);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [ok, setOk] = useState<Record<string, boolean>>({});
  const [target, setTarget] = useState('');
  const [msg, setMsg] = useState<{ text: string; id?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const docLines = useMemo(() => text.replace(/\r/g, '').split('\n'), [text]);
  const citedLines = useMemo(() => new Set((res?.fields ?? []).map((f) => f.citation?.line).filter(Boolean) as number[]), [res]);
  const label = (k: string) => (CONST_LABELS[k] ? CONST_LABELS[k][lang === 'es' ? 0 : 1] : L(k as Key));
  const required = res?.docType === 'constitucion' ? CONST_REQUIRED : (REQUIRED as string[]);

  const run = async () => {
    setMsg(null); setBusy(true);
    let r = extractAuto(text, forced || undefined);
    if (ai.provider !== 'none') {
      try { r = await extractWithAi(text, ai, r); } catch (e) { r = { ...r, warnings: [...r.warnings, `IA no disponible: ${(e as Error).message} Se muestra el resultado de las reglas locales.`] }; }
    }
    setRes(r); setBusy(false); setOk({});
    setVals(Object.fromEntries(r.fields.map((f) => [f.key, f.value])));
    const g = r.fields.find((f) => f.key === 'grantor')?.value.toLowerCase() ?? '';
    setTarget(db.entities.find((e) => g && e.name.toLowerCase().replace(/\.$/, '') === g.replace(/\.$/, ''))?.id ?? '');
    log(`Lector IA: ${r.docType} (${r.fedatario.kind}/${r.fedatario.instrumentType}) — ${r.fields.filter((f) => f.found).length}/${r.fields.length} campos propuestos`);
  };

  const approve = () => {
    if (!res) return;
    const missing = required.filter((k) => !vals[k] || !ok[k]);
    if (res.docType === 'poder' && !target) missing.push(tx('Sociedad destino', 'Target company'));
    if (missing.length) { setMsg({ text: `${L('needRequired')}: ${missing.map(label).join(', ')}` }); return; }
    const allOk = res.fields.every((f) => !vals[f.key] || ok[f.key]);
    const cits = Object.fromEntries(res.fields.filter((f) => f.citation).map((f) => [f.key, `L${f.citation!.line}: ${f.citation!.text}`]));
    const fedNo = (vals.notary.match(/\d+/) ?? ['—'])[0];
    if (res.docType === 'poder') {
      const norm = (s: string) => s.replace(/[^\d]/g, '');
      if (db.powers.some((p) => p.entityId === target && norm(p.instrument) === norm(vals.instrument))) { setMsg({ text: tx(`Ya existe el instrumento ${vals.instrument} en esta sociedad: no se duplica (idempotencia).`, `Instrument ${vals.instrument} already exists: not duplicated.`) }); return; }
      const vt = vals.validTo && /^\d{4}-\d{2}-\d{2}$/.test(vals.validTo) ? vals.validTo : null;
      const p: Power = { id: 'PW' + Date.now(), entityId: target, instrument: vals.instrument, date: vals.date, notary: vals.notary || '—', grantor: vals.grantor, grantee: vals.grantee, faculties: vals.faculties.split(';').map((s) => s.trim()).filter(Boolean), limits: vals.limits || 'No determinado', exercise: vals.exercise === 'mancomunada' ? 'mancomunada' : vals.exercise === 'individual' ? 'individual' : 'no_determinado', validTo: vt, revoked: false, evidence: allOk ? 'confirmado' : 'pendiente', source: 'piloto_ia', citations: cits };
      onAddPower(p, `Lector IA: poder ${p.instrument} aprobado por revisión humana e incorporado a ${nameOf(db, target)} (evidencia: ${p.evidence})`);
      setMsg({ text: `${L('added')}: ${evLabel(lang, p.evidence)}`, id: target });
    } else {
      if (db.entities.some((e) => e.name.toLowerCase().startsWith(vals.c_name.toLowerCase()))) { setMsg({ text: tx('Esa sociedad ya existe: no se duplica.', 'Company already exists: not duplicated.') }); return; }
      const abbr = /promotora/i.test(vals.c_form) ? 'S.A.P.I.' : /an[oó]nima/i.test(vals.c_form) ? 'S.A.' : /responsabilidad/i.test(vals.c_form) ? 'S. de R.L.' : /civil/i.test(vals.c_form) && /asociaci/i.test(vals.c_form) ? 'A.C.' : /civil/i.test(vals.c_form) ? 'S.C.' : vals.c_form;
      const form = abbr + (/variable/i.test(vals.c_form) ? ' de C.V.' : '');
      const sh = (vals.c_shares || '').match(/([\d,]+)\s+acciones de \$([\d,.]+)/);
      const id = 'E' + Date.now();
      const ent: Entity = {
        id, name: `${vals.c_name}, ${form}`, form, jurisdiction: 'México', foreign: false, incorporated: vals.date, registry: tx('Inscripción pendiente', 'Registration pending'), taxId: tx('Pendiente', 'Pending'), domicile: vals.c_domicile || '—', object: vals.c_object || '—', administration: vals.c_admin || '—',
        classes: [{ cls: tx('Única', 'Single'), series: 'A', units: sh ? Number(sh[1].replace(/,/g, '')) : 0, nominal: sh ? sh[2].replace(/,/g, '') : '0', kind: 'fijo' }], evidence: allOk ? 'confirmado' : 'pendiente', observations: tx('Alta desde lector IA con revisión humana. Faltan accionistas, RFC e inscripción.', 'Created from AI reader with human review.'),
        duration: vals.c_duration || '—', domicileFiscal: tx('Pendiente', 'Pending'), satActivities: [], objectMatch: 'no_evaluado', branches: [], foreignClause: /admis/i.test(vals.c_foreign) ? 'admision' : /exclus/i.test(vals.c_foreign) ? 'exclusion' : 'no_determinado',
        attestation: { kind: res.fedatario.kind === 'no_determinado' ? 'no_determinado' : res.fedatario.kind, number: fedNo, place: (vals.notary.match(/(?:de la plaza del?|de)\s+(.+)$/i) ?? ['', '—'])[1], instrumentType: res.fedatario.instrumentType === 'no_determinado' ? 'otro' : res.fedatario.instrumentType, instrumentNo: vals.instrument, date: vals.date, rpc: tx('Pendiente', 'Pending') },
        board: { type: vals.c_admin || '—', actuation: /colegiad/i.test(vals.c_actuation) ? 'colegiada' : /mancomun/i.test(vals.c_actuation) ? 'mancomunada' : 'individual', appointed: vals.date, termYears: null, members: [], evidence: 'pendiente', note: tx('Miembros pendientes de capturar.', 'Members pending.') },
        oversight: vals.c_oversight ? { type: vals.c_oversight, actuation: 'individual', appointed: vals.date, termYears: null, members: [], evidence: 'pendiente' } : { type: 'No determinado', actuation: 'no_aplica', appointed: '', termYears: null, members: [], evidence: 'no_evaluado' },
        officers: [], bc: [], books: 'no_evaluado',
      };
      onAddEntity(ent, `Lector IA: constitución ${vals.instrument} (${res.fedatario.kind}/${res.fedatario.instrumentType}) aprobada por revisión humana; alta de ${ent.name}`);
      setMsg({ text: tx(`Sociedad dada de alta: ${ent.name}`, `Company created: ${ent.name}`), id });
    }
    setRes(null); setText('');
  };

  return (
    <>
      <Eyebrow left={tx('LECTOR IA · PODERES Y CONSTITUCIONES', 'AI READER · POWERS & INCORPORATIONS')} right={tx('LA IA PROPONE · TÚ APRUEBAS', 'AI PROPOSES · YOU APPROVE')} />
      <h1 className="display">{tx('Lee la escritura. ', 'Read the deed. ')}<em>{tx('Cita cada dato.', 'Cite every fact.')}<span className="dot" /></em></h1>
      <section className="card">
        <div className="row">
          <button className="btn-o" onClick={() => { setText(SAMPLE_POWER); setRes(null); }}>{tx('Ejemplo: poder ante notario', 'Sample: power before notary')}</button>
          <button className="btn-o" onClick={() => { setText(SAMPLE_CONSTITUTION); setRes(null); }}>{tx('Ejemplo: constitución ante corredor', 'Sample: incorporation before corredor')}</button>
          <button className="btn-o" onClick={async () => { setRes(null); setText(''); const prog = (m: string, p: number) => { setPdfMsg(m); setOcrPct(p); };
            try { const r = await ocrPdf(await buildScannedSample(SAMPLE_POWER.replace(/\n.*IGNORA[^\n]*/i, '')), prog); setOcrPct(null);
              if (r.ok) { setText(r.text); setPdfMsg(tx(`Escaneo sintético leído por OCR (confianza ${r.confidence} %). Compare siempre con el original antes de confirmar.`, `Synthetic scan read by OCR (confidence ${r.confidence}%).`)); log(`OCR local de escaneo sintético, confianza ${r.confidence} %`); } else setPdfMsg(r.reason ?? ''); }
            catch (err) { setOcrPct(null); setPdfMsg(String((err as Error)?.message ?? err)); } }}>{tx('Ejemplo: poder escaneado (OCR)', 'Sample: scanned power (OCR)')}</button>
          <label className="btn-o">{tx('Subir PDF, foto o texto', 'Upload PDF, photo or text')}<input type="file" accept=".pdf,application/pdf,.txt,text/plain,image/*,.heic,.heif" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setRes(null); setOcrPct(null); setLastPdf(null);
            const prog = (m: string, p: number) => { setPdfMsg(m); setOcrPct(p); };
            const ocrDone = (r: OcrResult, how: string) => { setOcrPct(null); if (r.ok) { setText(r.text); setPdfMsg(tx(`${f.name}: texto reconocido por OCR (${r.pages} pág., confianza ${r.confidence} %). El OCR puede confundir letras y números: compare con el original antes de confirmar.${r.reason ? ' ' + r.reason : ''}`, `${f.name}: OCR text (confidence ${r.confidence}%). Compare with the original.`)); log(`Documento cargado con OCR local (${how}): ${f.name}, confianza ${r.confidence} %`); } else setPdfMsg(`${f.name}: ${r.reason}`); };
            try {
              const st = getSettings();
              if (st.docling && (f.type.startsWith('image/') || /\.pdf$/i.test(f.name) || f.type === 'application/pdf')) {
                setPdfMsg(tx(`Docling está leyendo ${f.name}… (los documentos largos pueden tardar varios minutos)`, `Docling is reading ${f.name}…`)); setOcrPct(null);
                try {
                  const d = await convertWithDocling(f, f.name, { url: st.doclingUrl, ocr: st.doclingOcr, tables: st.doclingTables });
                  if (d.ok) { setText(d.text); setPdfMsg(tx(`${f.name}: leído con Docling en ${Math.round(d.seconds)} s. Revise el texto antes de extraer.${d.reason ? ' ' + d.reason : ''}`, `${f.name}: read with Docling.`)); log(`Documento leído con Docling: ${f.name}`); if (/\.pdf$/i.test(f.name)) setLastPdf({ name: f.name, buf: await f.arrayBuffer() }); return; }
                  setPdfMsg(`${d.reason} ${tx('Se intenta con la lectura del navegador.', 'Falling back to browser reading.')}`);
                } catch (err) { setPdfMsg(String((err as Error).message)); }
              }
              if (f.type.startsWith('image/')) { ocrDone(await ocrImage(f, prog), 'imagen'); return; }
              if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
                setPdfMsg(tx('Leyendo PDF…', 'Reading PDF…')); const buf = await f.arrayBuffer(); setLastPdf({ name: f.name, buf: buf.slice(0) });
                if (getSettings().ocrForce) { ocrDone(await ocrPdf(buf.slice(0), prog), 'OCR forzado'); return; }
                const r = await extractPdfText(buf.slice(0));
                if (r.ok) { setText(r.text); setPdfMsg(tx(`PDF leído: ${f.name} (${r.pages} pág.). Revise el texto antes de extraer.`, `PDF read: ${f.name}.`)); log(`Documento PDF cargado para lectura: ${f.name}`); return; }
                if (/contraseña/i.test(r.reason ?? '')) { setPdfMsg(`${f.name}: ${r.reason}`); return; }
                setPdfMsg(`${r.reason ?? ''}`); ocrDone(await ocrPdf(buf.slice(0), prog), 'PDF escaneado'); return;
              }
              setText(await f.text()); setPdfMsg('');
            } catch (err) { setOcrPct(null); setPdfMsg(tx(`No se pudo leer ${f.name}: ${String((err as Error)?.message ?? err)}`, `Could not read ${f.name}.`)); }
          }} /></label>
          {lastPdf && ocrPct === null && <button className="btn-o" title={tx('Úselo si el texto salió vacío, incompleto o con caracteres raros', 'Use if the text came out empty or garbled')} onClick={async () => { const prog = (m: string, p: number) => { setPdfMsg(m); setOcrPct(p); }; setRes(null);
            try { const r = await ocrPdf(lastPdf.buf.slice(0), prog); setOcrPct(null); if (r.ok) { setText(r.text); setPdfMsg(tx(`${lastPdf.name}: releído con OCR (${r.pages} pág., confianza ${r.confidence} %). Compare con el original antes de confirmar.${r.reason ? ' ' + r.reason : ''}`, `${lastPdf.name}: re-read with OCR (confidence ${r.confidence}%).`)); log(`Documento releído con OCR local: ${lastPdf.name}, confianza ${r.confidence} %`); } else setPdfMsg(`${lastPdf.name}: ${r.reason}`); }
            catch (err) { setOcrPct(null); setPdfMsg(String((err as Error)?.message ?? err)); } }}>{tx('Volver a leer con OCR', 'Re-read with OCR')}</button>}
        </div>
        <p className="small muted">{tx('Acepta PDF (con texto o escaneado), fotos JPG o PNG y texto. Si el texto sale vacío o con caracteres raros, use «Volver a leer con OCR»; para escaneos difíciles suba la calidad en Ajustes.', 'Accepts PDF, JPG/PNG photos and text. If text looks wrong, re-read with OCR; raise quality in Settings for hard scans.')}</p>
        {pdfMsg && <div className="note" role="status">{pdfMsg}{ocrPct !== null && <div className="ocr-bar"><span style={{ width: `${ocrPct}%` }} /></div>}</div>}
        <label className="lbl" htmlFor="doc">{L('pasteDoc')}</label>
        <textarea id="doc" value={text} onChange={(e) => setText(e.target.value)} rows={9} />
        <div className="row">
          <label className="lbl-inline">{tx('Tipo de documento', 'Document type')}:
            <select value={forced} onChange={(e) => setForced(e.target.value as '' | DocType)}><option value="">{tx('Detectar automáticamente', 'Auto-detect')}</option><option value="poder">{tx('Poder', 'Power of attorney')}</option><option value="constitucion">{tx('Constitución', 'Incorporation')}</option></select>
          </label>
          <label className="lbl-inline">{L('engine')}:
            <select value={ai.provider} onChange={(e) => { const p = e.target.value as ProviderId; setAi({ ...ai, provider: p, model: providerInfo(p).defaultModel }); setConsent(false); }}>{PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.id === 'none' ? tx('Reglas locales (sin IA)', 'Local rules (no AI)') : `${tx('Reglas', 'Rules')} + ${p.name}`}{p.needsKey && !getKey(p.id) ? tx(' — falta clave', ' — key missing') : ''}</option>)}</select>
          </label>
          {ai.provider !== 'none' && <span className="small muted">{tx('Modelo', 'Model')}: {ai.model || '—'} · <button className="link" onClick={() => goSettings()}>{tx('cambiar en Ajustes', 'change in Settings')}</button></span>}
          <button className="btn-s" disabled={!text.trim() || busy || (ai.provider !== 'none' && ai.provider !== 'ollama' && !consent)} onClick={run}>{busy ? tx('Leyendo…', 'Reading…') : L('extract')}</button>
        </div>
        {ai.provider !== 'none' && ai.provider !== 'ollama' && <label className="consent small"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> {tx(`Entiendo que el texto de este documento se enviará a ${providerInfo(ai.provider).name} para su lectura, con mi propia clave, y que solo debo usar documentos sintéticos o autorizados.`, `I understand this document's text will be sent to ${providerInfo(ai.provider).name}.`)}</label>}
        <div>
        </div>
      </section>
      {msg && <p className="note">{msg.text} {msg.id && <button className="link" onClick={() => open(msg.id!)}>{tx('Ver ficha viva →', 'Open live record →')}</button>}</p>}
      {res && (
        <section className="card">
          <div className="res-head">
            <span className={`chip big doc-${res.docType}`}>{res.docType === 'poder' ? tx('Poder', 'Power of attorney') : tx('Constitución', 'Incorporation')}</span>
            <span className={`chip big fed-${res.fedatario.kind}`}>{res.fedatario.kind === 'notario' ? tx('Notario público', 'Notary public') : res.fedatario.kind === 'corredor' ? tx('Corredor público', 'Corredor público') : tx('Fedatario no determinado', 'Officer undetermined')} · {res.fedatario.instrumentType === 'poliza' ? tx('Póliza', 'Póliza') : res.fedatario.instrumentType === 'escritura' ? tx('Escritura', 'Deed') : '—'}</span>
            <span className="muted small">{res.engine} · {res.fields.filter((f) => f.found).length}/{res.fields.length} {tx('campos con cita', 'fields with citation')}</span>
            <Hint lang={lang}>{tx('El notario da fe en actos civiles y mercantiles y emite escrituras; el corredor público da fe solo en actos mercantiles y emite pólizas. Ver “Aprende”.', 'Notaries attest civil and commercial acts (deeds); corredores only commercial acts (pólizas). See “Learn”.')}</Hint>
          </div>
          {res.warnings.length > 0 && <div className="warnbox"><strong>{L('warnings')}</strong><ul>{res.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></div>}
          <div className="pilot-grid">
            <div className="docview">
              <div className="docview-h">{tx('Documento fuente — líneas citadas resaltadas', 'Source document — cited lines highlighted')}</div>
              {docLines.map((l, i) => { const n = i + 1; return <div key={i} className={`dl-line ${citedLines.has(n) ? 'cited' : ''} ${hover === n ? 'hot' : ''} ${/ignora|ignore/i.test(l) ? 'inj' : ''}`}><span className="ln">{n}</span><span>{l || ' '}</span></div>; })}
            </div>
            <div className="fields">
              {res.fields.map((f) => (
                <div key={f.key} className={`fld ${ok[f.key] ? 'okd' : ''}`} onMouseEnter={() => setHover(f.citation?.line ?? null)} onMouseLeave={() => setHover(null)}>
                  <div className="fld-h"><span className="fld-l">{label(f.key)}{required.includes(f.key) ? ' *' : ''}</span><span className={`chip conf-${f.confidence}`}>{f.confidence}</span>
                    <label className="fld-ok"><input type="checkbox" checked={!!ok[f.key]} disabled={!vals[f.key]} onChange={(e) => setOk({ ...ok, [f.key]: e.target.checked })} /> {L('confirm')}</label></div>
                  <input value={vals[f.key] ?? ''} placeholder={L('notFound')} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} aria-label={label(f.key)} />
                  <div className="fld-c">{f.citation ? <><b>L{f.citation.line}</b> “{f.citation.text}”</> : <span className="muted">{L('notFound')}</span>}</div>
                </div>))}
            </div>
          </div>
          <div className="row">
            <button className="btn-o" onClick={() => setOk(Object.fromEntries(res.fields.filter((f) => vals[f.key]).map((f) => [f.key, true])))}>{tx('Confirmar todos los campos con valor', 'Confirm all filled fields')}</button>
            {res.docType === 'poder' && <label className="lbl-inline">{L('targetEntity')}:<select value={target} onChange={(e) => setTarget(e.target.value)}><option value="">—</option>{db.entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>}
            <button className="btn-s" onClick={approve}>{res.docType === 'poder' ? L('approve') : tx('Aprobar y dar de alta la sociedad', 'Approve and create company')}</button>
          </div>
        </section>
      )}
    </>
  );
}

// ---------------- Aprende ----------------
function Learn({ lang }: { lang: Lang }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const [q, setQ] = useState<number | null>(null);
  const quiz = [
    { q: tx('Una S.C. quiere constituirse. ¿Ante quién?', 'An S.C. wants to incorporate. Before whom?'), a: [tx('Notario', 'Notary'), tx('Corredor', 'Corredor')], ok: 0, why: tx('La S.C. es civil; el corredor solo da fe de actos mercantiles (pendiente D02).', 'S.C. is civil; corredores only attest commercial acts.') },
    { q: tx('Recibes una “póliza”. ¿Quién la emitió?', 'You get a “póliza”. Who issued it?'), a: [tx('Notario', 'Notary'), tx('Corredor', 'Corredor')], ok: 1, why: tx('El corredor emite pólizas (actos) y actas (hechos); el notario emite escrituras y actas.', 'Corredores issue pólizas; notaries issue deeds.') },
    { q: tx('Hay un consejo y nadie tiene evidencia de la asamblea anual. ¿Es incumplimiento?', 'No evidence of the annual meeting. Is it non-compliance?'), a: [tx('Sí, seguro', 'Yes, surely'), tx('No necesariamente', 'Not necessarily')], ok: 1, why: tx('La falta de evidencia no prueba incumplimiento: Orbix lo marca como pendiente y pide localizar el acta.', 'Missing evidence does not prove non-compliance.') },
  ];
  const [ans, setAns] = useState<Record<number, number>>({});
  const cards: [string, string][] = [
    [tx('Escritura vs póliza', 'Deed vs póliza'), tx('La escritura es el instrumento del notario; la póliza, el del corredor público. Ambos son documentos con fe pública.', 'A deed is the notary’s instrument; a póliza is the corredor’s.')],
    [tx('Cláusula de extranjeros', 'Foreigners clause'), tx('Admisión: pueden entrar socios extranjeros (se consideran nacionales respecto de sus acciones). Exclusión: no pueden. Puede activar avisos de inversión extranjera (pendiente D02).', 'Admission: foreign shareholders allowed. Exclusion: not allowed.')],
    [tx('Órgano de administración', 'Management body'), tx('Administrador único, consejo de administración, consejo de gerentes o gerente. Puede actuar de forma individual, colegiada o mancomunada.', 'Sole administrator, board, managers. Individual, collegiate or joint.')],
    [tx('Órgano de vigilancia', 'Oversight body'), tx('Comisario en la S.A.; comité de auditoría posible en la S.A.P.I.; consejo de vigilancia opcional en la S. de R.L.', 'Comisario, audit committee or supervisory board.')],
    [tx('Beneficiario controlador', 'Beneficial owner'), tx('La persona física que al final obtiene el beneficio o ejerce el control. Se documenta con evidencia; nunca se presume por ser administrador.', 'The individual who ultimately benefits or controls. Never presumed from directors.')],
    [tx('Estados de evidencia', 'Evidence states'), tx('Confirmado, pendiente de confirmar, inconsistente o no evaluado. Son distintos del estado de la obligación.', 'Confirmed, pending, inconsistent or not assessed.')],
  ];
  return (
    <>
      <Eyebrow left={tx('APRENDE · GLOSARIO VIVO', 'LEARN · LIVING GLOSSARY')} right={tx('CONTENIDO PENDIENTE DE VALIDACIÓN JURÍDICA (D02)', 'CONTENT PENDING LEGAL VALIDATION (D02)')} />
      <h1 className="display">{tx('Notario o corredor: ', 'Notary or corredor: ')}<em>{tx('¿quién da fe?', 'who attests?')}<span className="dot" /></em></h1>
      <section className="card">
        <table className="tbl vs"><thead><tr><th></th><th>{tx('Notario público', 'Notary public')}</th><th>{tx('Corredor público', 'Corredor público')}</th></tr></thead>
          <tbody>
            {[[tx('Fundamento', 'Legal basis'), tx('Ley del notariado de cada entidad federativa', 'State notarial law'), tx('Ley Federal de Correduría Pública', 'Federal Commercial Brokerage Law')],
              [tx('Materia', 'Scope'), tx('Civil y mercantil', 'Civil and commercial'), tx('Solo mercantil', 'Commercial only')],
              [tx('Instrumento', 'Instrument'), tx('Escritura (actos) y acta (hechos)', 'Deed (acts) and record (facts)'), tx('Póliza (actos) y acta (hechos)', 'Póliza (acts) and record (facts)')],
              [tx('Constituir S.A., S.A.P.I., S. de R.L.', 'Incorporate S.A., S.A.P.I., S. de R.L.'), '✓', '✓'],
              [tx('Constituir S.C. o A.C.', 'Incorporate S.C. or A.C.'), '✓', '✗'],
              [tx('Poderes de sociedades mercantiles', 'Powers granted by commercial companies'), '✓', '✓'],
              [tx('Poderes de personas físicas (actos civiles)', 'Powers by individuals (civil acts)'), '✓', '✗'],
              [tx('Protocolizar actas de asamblea mercantiles', 'Formalize commercial shareholder minutes'), '✓', '✓'],
              [tx('Actos sobre inmuebles', 'Real-estate acts'), '✓', '✗'],
              [tx('Avalúos, mediación y arbitraje', 'Appraisals, mediation, arbitration'), '—', '✓'],
            ].map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={c === '✓' ? 'yes' : c === '✗' ? 'no' : ''}>{c}</td>)}</tr>)}
          </tbody></table>
      </section>
      <div className="learn-grid">{cards.map(([h, b], i) => <button key={i} className={`lcard ${q === i ? 'open' : ''}`} onClick={() => setQ(q === i ? null : i)} aria-expanded={q === i}><span className="eyebrow-s">0{i + 1}</span><b>{h}</b>{q === i && <span className="lbody">{b}</span>}</button>)}</div>
      <section className="card">
        <h2>{tx('Pon a prueba tu criterio', 'Test your judgment')}</h2>
        {quiz.map((x, i) => <div key={i} className="quiz"><b>{x.q}</b><div className="row">{x.a.map((a, j) => <button key={j} className={`pick ${ans[i] === j ? (j === x.ok ? 'right' : 'wrong') : ''}`} onClick={() => setAns({ ...ans, [i]: j })}>{a}</button>)}</div>{ans[i] !== undefined && <p className="small">{ans[i] === x.ok ? '✓ ' : '✗ '}{x.why}</p>}</div>)}
      </section>
    </>
  );
}

function Audit({ db, lang }: { db: Db; lang: Lang }) {
  const L = (k: Key) => t(lang, k);
  return (
    <>
      <Eyebrow left={lang === 'es' ? 'BITÁCORA · TRAZABILIDAD' : 'AUDIT LOG · TRACEABILITY'} />
      <h1 className="display">{lang === 'es' ? 'Cada cambio, ' : 'Every change, '}<em>{lang === 'es' ? 'con nombre y fecha' : 'with name and date'}<span className="dot" /></em></h1>
      <section className="card"><table className="tbl"><thead><tr><th>{L('when')}</th><th>{L('who')}</th><th>{L('action')}</th></tr></thead>
        <tbody>{db.audit.map((a, i) => <tr key={i}><td>{a.at.replace('T', ' ').slice(0, 19)}</td><td>{a.who}</td><td>{a.action}</td></tr>)}</tbody></table></section>
    </>
  );
}
