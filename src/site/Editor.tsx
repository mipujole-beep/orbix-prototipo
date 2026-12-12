import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Lang } from '../i18n';
import {
  ACCENTS, BACKGROUNDS, DEFAULT_THEME, FONTS, GROUPS, LIMITS, SECTION_LABELS, TEXT_DEFS, WIDTHS,
  freshDefaults, maxLen, normalize, type Accent, type Background, type FontName, type GroupId, type SiteContent, type Theme, type Width,
} from './content';
import { exportJson, importJson, isSiteEditor, listVersions, loadDraft, loadLocalDraft, loadPublished, publish, saveDraft, saveLocalDraft, type SiteVersion } from './store';
import Preview, { type Device } from './Preview';
import Visits, { VisitsSide, devOpenVisits } from './Visits';
import type { VisitDays } from './store';

type Mode = 'checking' | 'cloud' | 'local';
type Status = 'dirty' | 'saved' | 'published';
type Tab = 'texts' | 'sections' | 'design' | 'history' | 'visits';
interface Hist { past: SiteContent[]; present: SiteContent; future: SiteContent[] }

const TABS: [Tab, string][] = [['texts', 'Textos'], ['sections', 'Secciones'], ['design', 'Diseño'], ['history', 'Historial'], ['visits', 'Visitas']];
const STATUS_LABEL: Record<Status, string> = { dirty: 'Borrador sin guardar', saved: 'Guardado', published: 'Publicado' };
const DEVICES: [Device, string][] = [['desktop', 'Escritorio'], ['tablet', 'Tableta'], ['mobile', 'Móvil']];
const fieldId = (id: string) => `se-f-${id.replace(/\./g, '-')}`;
const fmtDate = (iso: string) => { try { return new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return iso; } };

/**
 * Panel del sitio (#panel): edita textos, orden de secciones y diseño de la página de inicio,
 * siempre dentro del Brand Kit. Con cuenta de editora guarda y publica en Supabase; sin ella, modo local.
 */
export default function Editor({ initialLang, published, onExit, onPublished }: { initialLang: Lang; published: SiteContent; onExit: () => void; onPublished: (c: SiteContent) => void }) {
  const [mode, setMode] = useState<Mode>('checking');
  const [hist, setHist] = useState<Hist>(() => ({ past: [], present: published, future: [] }));
  const [status, setStatus] = useState<Status>('published');
  const [tab, setTab] = useState<Tab>(() => (devOpenVisits() ? 'visits' : 'texts'));
  const [lang, setLang] = useState<Lang>(initialLang);
  const [device, setDevice] = useState<Device>('desktop');
  const [group, setGroup] = useState<GroupId>('hero');
  const [selected, setSelected] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<null | 'publish' | 'reset' | 'exit'>(null);
  const [versions, setVersions] = useState<SiteVersion[] | null>(null);
  const [days, setDays] = useState<VisitDays>(30);
  const touched = useRef(false);
  const last = useRef<{ key?: string; t: number }>({ t: 0 });
  const fileRef = useRef<HTMLInputElement>(null);
  const present = hist.present;
  const clean = useMemo(() => normalize(present), [present]);

  // Carga inicial: borrador en la nube (editora) o en este navegador (modo local).
  useEffect(() => {
    let alive = true;
    (async () => {
      let start: SiteContent | null = null; let st: Status = 'published'; let m: Mode = 'local';
      if (await isSiteEditor()) {
        try { const d = await loadDraft(); start = d ?? (await loadPublished()); st = d ? 'saved' : 'published'; m = 'cloud'; } catch { m = 'local'; }
      }
      if (m === 'local') { const d = loadLocalDraft(); if (d) { start = d; st = 'saved'; } }
      if (!alive) return;
      setMode(m);
      if (start && !touched.current) { setHist({ past: [], present: start, future: [] }); setStatus(st); }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (tab !== 'history' || mode !== 'cloud') return;
    let alive = true;
    listVersions().then((v) => { if (alive) setVersions(v); }).catch((e) => { if (alive) { setVersions([]); setErr(e instanceof Error ? e.message : String(e)); } });
    return () => { alive = false; };
  }, [tab, mode]);

  const update = useCallback((fn: (c: SiteContent) => SiteContent, key?: string) => {
    touched.current = true;
    setHist((h) => {
      const now = Date.now();
      const merge = !!key && key === last.current.key && now - last.current.t < 1200;
      last.current = { key, t: now };
      const next = fn(h.present);
      return merge ? { ...h, present: next } : { past: [...h.past.slice(-99), h.present], present: next, future: [] };
    });
    setStatus('dirty'); setErr('');
  }, []);
  const undo = useCallback(() => { last.current = { t: 0 }; setHist((h) => (h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h)); setStatus('dirty'); setMsg('Cambio deshecho.'); }, []);
  const redo = useCallback(() => { last.current = { t: 0 }; setHist((h) => (h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h)); setStatus('dirty'); setMsg('Cambio rehecho.'); }, []);

  const setText = (id: string, l: Lang, v: string) => update((c) => ({ ...c, texts: { ...c.texts, [id]: { ...c.texts[id], [l]: v } } }), `t:${id}:${l}`);
  const setTheme = (patch: Partial<Theme>, key?: string) => update((c) => ({ ...c, theme: { ...c.theme, ...patch } }), key);

  const save = async () => {
    setBusy(true); setErr('');
    try {
      if (mode === 'cloud') { await saveDraft(clean); setMsg('Borrador guardado en la nube.'); }
      else { saveLocalDraft(clean); setMsg('Borrador guardado en este navegador.'); }
      setHist((h) => ({ ...h, present: clean })); setStatus('saved');
    } catch (e) { setErr(`No se pudo guardar: ${e instanceof Error ? e.message : String(e)}`); } finally { setBusy(false); }
  };
  const doPublish = async () => {
    setConfirm(null); setBusy(true); setErr('');
    try {
      await publish(clean); onPublished(clean); setHist((h) => ({ ...h, present: clean })); setStatus('published'); setMsg('Publicado. La página de inicio ya muestra estos cambios.');
      if (tab === 'history') setVersions(await listVersions());
    } catch (e) { setErr(`No se pudo publicar: ${e instanceof Error ? e.message : String(e)}`); } finally { setBusy(false); }
  };
  const doExport = () => {
    const blob = new Blob([exportJson(clean)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `orbix-sitio-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg('JSON exportado.');
  };
  const doImport = async (f: File | undefined) => {
    if (!f) return;
    try { const c = importJson(await f.text()); update(() => c); setMsg(`Importado «${f.name}». Revisa la vista previa y guarda el borrador.`); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  };
  const exit = () => (status === 'dirty' ? setConfirm('exit') : onExit());

  // Atajos: ⌘/Ctrl+Z, ⇧⌘Z, ⌘S (fuera de los campos de texto, deshacer es el del navegador).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const inField = (e.target as HTMLElement | null)?.closest('input, textarea');
      const key = e.key.toLowerCase();
      if (key === 's') { e.preventDefault(); if (!busy) void save(); }
      else if (key === 'z' && !inField) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (key === 'y' && !inField) { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => {
    if (status !== 'dirty') return;
    const w = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', w); return () => window.removeEventListener('beforeunload', w);
  }, [status]);

  const pick = (id: string) => {
    const d = TEXT_DEFS.find((x) => x.id === id); if (!d) return;
    setTab('texts'); setGroup(d.group); setSelected(id);
    requestAnimationFrame(() => requestAnimationFrame(() => { const el = document.getElementById(fieldId(id)) as HTMLElement | null; el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); }));
  };

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!n) return;
    e.preventDefault();
    const next = TABS[(i + n + TABS.length) % TABS.length][0];
    setTab(next); document.getElementById(`se-tab-${next}`)?.focus();
  };

  return (
    <div className="se">
      <header className="se-top">
        <div className="se-brand"><img src="/brand/orbix-logo-primary.svg" alt="Orbix by Casiopea" /><span>Panel del sitio</span></div>
        <p className={`se-status s-${status}`} role="status" aria-live="polite"><i aria-hidden="true" />{mode === 'checking' ? 'Comprobando acceso…' : mode === 'local' && status === 'published' ? 'Sin cambios' : STATUS_LABEL[status]}</p>
        <div className="se-actions">
          <button type="button" className="se-b ghost" onClick={undo} disabled={!hist.past.length} aria-keyshortcuts="Control+Z Meta+Z">Deshacer</button>
          <button type="button" className="se-b ghost" onClick={redo} disabled={!hist.future.length} aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z">Rehacer</button>
          <button type="button" className="se-b ghost" onClick={() => setConfirm('reset')}>Restablecer todo</button>
          <span className="se-sep" aria-hidden="true" />
          <button type="button" className="se-b" onClick={save} disabled={busy || mode === 'checking'}>Guardar borrador</button>
          <button type="button" className="se-b primary" onClick={() => setConfirm('publish')} disabled={busy || mode !== 'cloud'} title={mode !== 'cloud' ? 'Para publicar, entra con una cuenta de editora.' : undefined}>Publicar</button>
          <button type="button" className="se-b link" onClick={exit}>Salir del panel</button>
        </div>
      </header>

      {mode === 'local' && <p className="se-banner" role="note">Modo local: los cambios solo se guardan en este navegador. Para publicar, entra con una cuenta de editora.</p>}
      <div className="se-live" aria-live="polite">{msg}</div>
      {err && <p className="se-err" role="alert">{err}<button type="button" className="se-b link" onClick={() => setErr('')}>Cerrar</button></p>}

      <div className="se-body">
        <aside className="se-side" aria-label="Opciones de edición">
          <div className="se-tabs" role="tablist" aria-label="Secciones del panel">
            {TABS.map(([id, label], i) => (
              <button key={id} id={`se-tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls={`se-panel-${id}`} tabIndex={tab === id ? 0 : -1}
                className={tab === id ? 'on' : ''} onClick={() => setTab(id)} onKeyDown={(e) => onTabKey(e, i)}>{label}</button>
            ))}
          </div>
          <div className="se-scroll" id={`se-panel-${tab}`} role="tabpanel" aria-labelledby={`se-tab-${tab}`}>
            {tab === 'texts' && <TextsTab content={present} lang={lang} setLang={setLang} group={group} setGroup={setGroup} selected={selected} setSelected={setSelected} setText={setText} />}
            {tab === 'sections' && <SectionsTab content={present} update={update} announce={setMsg} />}
            {tab === 'design' && <DesignTab theme={present.theme} setTheme={setTheme} />}
            {tab === 'visits' && <VisitsSide days={days} setDays={setDays} />}
            {tab === 'history' && <HistoryTab mode={mode} versions={versions} onRestore={(v) => { update(() => v.content); setMsg(`Versión ${v.version} restaurada en el borrador. Guarda o publica para conservarla.`); }} />}
          </div>
          {tab !== 'visits' && <div className="se-file">
            <button type="button" className="se-b ghost sm" onClick={doExport}>Exportar JSON</button>
            <button type="button" className="se-b ghost sm" onClick={() => fileRef.current?.click()}>Importar JSON</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void doImport(e.target.files?.[0])} />
          </div>}
        </aside>

        {tab === 'visits' ? <section className="se-view vz-view" aria-label="Visitas"><Visits mode={mode} days={days} /></section> : <section className="se-view" aria-label="Vista previa">
          <div className="se-viewbar">
            <div className="se-seg" role="radiogroup" aria-label="Ancho de la vista previa">
              {DEVICES.map(([d, label]) => <button key={d} type="button" role="radio" aria-checked={device === d} className={device === d ? 'on' : ''} onClick={() => setDevice(d)}>{label}</button>)}
            </div>
            <span className="se-hint">Haz clic en un texto de la vista previa para editarlo.</span>
            <div className="se-seg" role="radiogroup" aria-label="Idioma de la vista previa">
              {(['es', 'en'] as Lang[]).map((l) => <button key={l} type="button" role="radio" aria-checked={lang === l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)} lang={l}>{l === 'es' ? 'Español' : 'English'}</button>)}
            </div>
          </div>
          <Preview content={clean} lang={lang} setLang={setLang} device={device} selected={selected} onPick={pick} />
        </section>}
      </div>

      <Confirm open={confirm === 'publish'} title="¿Publicar estos cambios?" confirmLabel="Publicar ahora" onConfirm={doPublish} onCancel={() => setConfirm(null)}>
        <ul>
          <li>La página de inicio cambia de inmediato para <b>todas las personas</b> que la visiten.</li>
          <li>Se publican los textos en español e inglés, el orden de las secciones y el diseño.</li>
          <li>La versión queda en el historial y se puede restaurar después.</li>
        </ul>
      </Confirm>
      <Confirm open={confirm === 'reset'} title="¿Restablecer todo?" confirmLabel="Restablecer" danger onConfirm={() => { setConfirm(null); update(() => freshDefaults()); setMsg('Se restablecieron los textos, secciones y diseño de marca en el borrador.'); }} onCancel={() => setConfirm(null)}>
        <p>El borrador vuelve a los textos originales, todas las secciones visibles y el diseño de marca. Nada se publica hasta que pulses «Publicar». Puedes deshacerlo.</p>
      </Confirm>
      <Confirm open={confirm === 'exit'} title="Tienes cambios sin guardar" confirmLabel="Salir sin guardar" danger onConfirm={() => { setConfirm(null); onExit(); }} onCancel={() => setConfirm(null)}>
        <p>Si sales ahora, se pierden los cambios que no guardaste en el borrador.</p>
      </Confirm>
    </div>
  );
}

/* ---------------- Textos ---------------- */
function TextsTab({ content, lang, setLang, group, setGroup, selected, setSelected, setText }: {
  content: SiteContent; lang: Lang; setLang: (l: Lang) => void; group: GroupId; setGroup: (g: GroupId) => void;
  selected: string | null; setSelected: (id: string | null) => void; setText: (id: string, l: Lang, v: string) => void;
}) {
  const defs = TEXT_DEFS.filter((d) => d.group === group);
  return (
    <div className="se-texts">
      <div className="se-row">
        <label className="se-lbl" htmlFor="se-group">Sección</label>
        <select id="se-group" className="se-select" value={group} onChange={(e) => setGroup(e.target.value as GroupId)}>
          {GROUPS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
        </select>
      </div>
      <div className="se-row">
        <span className="se-lbl" id="se-lang-l">Idioma</span>
        <div className="se-seg" role="radiogroup" aria-labelledby="se-lang-l">
          {(['es', 'en'] as Lang[]).map((l) => <button key={l} type="button" role="radio" aria-checked={lang === l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{l === 'es' ? 'ES · Español' : 'EN · English'}</button>)}
        </div>
      </div>
      {defs.map((d) => {
        const v = content.texts[d.id]?.[lang] ?? '';
        const max = maxLen(d);
        const orig = lang === 'es' ? d.es : d.en;
        const id = fieldId(d.id);
        const props = {
          id, value: v, maxLength: max, lang, 'aria-describedby': `${id}-c`,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setText(d.id, lang, e.target.value),
          onFocus: () => setSelected(d.id),
        };
        return (
          <div key={d.id} className={`se-field ${selected === d.id ? 'sel' : ''}`}>
            <label htmlFor={id}>{d.label}</label>
            {d.long ? <textarea {...props} rows={Math.min(6, Math.max(2, Math.ceil(v.length / 38)))} /> : <input type="text" {...props} />}
            <div className="se-meta" id={`${id}-c`}>
              <span className={v.length > max * 0.9 ? 'near' : ''}>{v.length}/{max} caracteres</span>
              {!v.trim() && (d.optional ? <span>Vacío: no se muestra.</span> : <span className="warn">Vacío: se usará el texto original.</span>)}
              {v !== orig && <button type="button" className="se-b link sm" onClick={() => setText(d.id, lang, orig)}>Restaurar original</button>}
            </div>
          </div>
        );
      })}
      <p className="se-note">Solo texto: el formato HTML se elimina al guardar. Los datos ficticios de las ilustraciones no se editan aquí.</p>
    </div>
  );
}

/* ---------------- Secciones ---------------- */
function SectionsTab({ content, update, announce }: { content: SiteContent; update: (fn: (c: SiteContent) => SiteContent, key?: string) => void; announce: (m: string) => void }) {
  const list = content.sections;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= list.length) return;
    const name = SECTION_LABELS[list[i].id];
    update((c) => { const s = [...c.sections]; [s[i], s[j]] = [s[j], s[i]]; return { ...c, sections: s }; });
    announce(`«${name}» ahora está en la posición ${j + 1} de ${list.length}.`);
    requestAnimationFrame(() => document.getElementById(`se-mv-${list[i].id}-${d < 0 ? 'up' : 'down'}`)?.focus());
  };
  const toggle = (i: number) => {
    const s = list[i];
    update((c) => ({ ...c, sections: c.sections.map((x, k) => (k === i ? { ...x, visible: !x.visible } : x)) }));
    announce(`«${SECTION_LABELS[s.id]}» ${s.visible ? 'oculta' : 'visible'}.`);
  };
  return (
    <div className="se-secs">
      <p className="se-note">Cambia el orden con las flechas y decide qué secciones se ven. La portada y el cierre con el acceso no se mueven.</p>
      <ol className="se-sec-list">
        <li className="fixed"><span className="se-sec-n">—</span><span className="se-sec-name">Portada</span><span className="se-tag">Fija</span></li>
        {list.map((s, i) => (
          <li key={s.id} className={s.visible ? '' : 'off'}>
            <span className="se-sec-n">{i + 1}</span>
            <span className="se-sec-name">{SECTION_LABELS[s.id]}</span>
            <label className="se-switch"><input type="checkbox" checked={s.visible} onChange={() => toggle(i)} /><span>{s.visible ? 'Visible' : 'Oculta'}</span></label>
            <span className="se-mv">
              <button id={`se-mv-${s.id}-up`} type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir «${SECTION_LABELS[s.id]}»`}>↑</button>
              <button id={`se-mv-${s.id}-down`} type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label={`Bajar «${SECTION_LABELS[s.id]}»`}>↓</button>
            </span>
          </li>
        ))}
        <li className="fixed"><span className="se-sec-n">—</span><span className="se-sec-name">Cierre y acceso</span><span className="se-tag">Fija</span></li>
      </ol>
    </div>
  );
}

/* ---------------- Diseño ---------------- */
function DesignTab({ theme, setTheme }: { theme: Theme; setTheme: (p: Partial<Theme>, key?: string) => void }) {
  const fontSample = 'La información corporativa, en un solo lugar.';
  return (
    <div className="se-design">
      <p className="se-note">Solo valores del Brand Kit. El logotipo y la identidad de marca no se editan aquí: esos cambios requieren aprobación de la PO.</p>

      <fieldset className="se-fs">
        <legend>Color de los botones</legend>
        <div className="se-swatches">
          {(Object.keys(ACCENTS) as Accent[]).map((k) => (
            <label key={k} className="se-swatch">
              <input type="radio" name="se-accent" checked={theme.accent === k} onChange={() => setTheme({ accent: k })} />
              <span className="chip" style={{ background: ACCENTS[k].hex, color: ACCENTS[k].fg }} aria-hidden="true">Aa</span>
              <span>{ACCENTS[k].label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="se-fs">
        <legend>Fondo de la página</legend>
        <div className="se-swatches">
          {(Object.keys(BACKGROUNDS) as Background[]).map((k) => (
            <label key={k} className="se-swatch">
              <input type="radio" name="se-bg" checked={theme.background === k} onChange={() => setTheme({ background: k })} />
              <span className="chip bg" style={{ background: BACKGROUNDS[k].hex }} aria-hidden="true" />
              <span>{BACKGROUNDS[k].label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {([['headingFont', 'Tipografía de títulos y citas'], ['bodyFont', 'Tipografía del texto']] as const).map(([field, legend]) => (
        <fieldset key={field} className="se-fs">
          <legend>{legend}</legend>
          <div className="se-fonts">
            {(Object.keys(FONTS) as FontName[]).map((f) => (
              <label key={f} className="se-font">
                <input type="radio" name={`se-${field}`} checked={theme[field] === f} onChange={() => setTheme({ [field]: f } as Partial<Theme>)} />
                <span className="se-font-card">
                  <span className="se-font-name">{f}</span>
                  <span className="se-font-sample" style={{ fontFamily: FONTS[f] }}>{fontSample}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      <Slider id="se-base" label="Tamaño del texto" value={theme.baseSize} min={LIMITS.base[0]} max={LIMITS.base[1]} step={1} fmt={(v) => `${v} px`} onChange={(v) => setTheme({ baseSize: v }, 'baseSize')} />
      <Slider id="se-scale" label="Escala de los títulos" value={theme.headingScale} min={LIMITS.scale[0]} max={LIMITS.scale[1]} step={0.05} fmt={(v) => `${Math.round(v * 100)} %`} onChange={(v) => setTheme({ headingScale: v }, 'headingScale')} />
      <Slider id="se-radius" label="Esquinas de los botones" value={theme.radius} min={LIMITS.radius[0]} max={LIMITS.radius[1]} step={1} fmt={(v) => `${v} px`} onChange={(v) => setTheme({ radius: v }, 'radius')} />

      <fieldset className="se-fs">
        <legend>Ancho del contenido</legend>
        <div className="se-seg wide">
          {WIDTHS.map((w) => (
            <label key={w} className={theme.width === w ? 'on' : ''}>
              <input type="radio" name="se-width" checked={theme.width === w} onChange={() => setTheme({ width: w as Width })} />
              {w === 1040 ? 'Estrecho' : w === 1180 ? 'Normal' : 'Amplio'} <small>{w} px</small>
            </label>
          ))}
        </div>
      </fieldset>

      <button type="button" className="se-b ghost" onClick={() => setTheme({ ...DEFAULT_THEME })}>Restablecer diseño de marca</button>
    </div>
  );
}

function Slider({ id, label, value, min, max, step, fmt, onChange }: { id: string; label: string; value: number; min: number; max: number; step: number; fmt: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <div className="se-slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{fmt(value)}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={fmt(value)} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/* ---------------- Historial ---------------- */
function HistoryTab({ mode, versions, onRestore }: { mode: Mode; versions: SiteVersion[] | null; onRestore: (v: SiteVersion) => void }) {
  if (mode !== 'cloud') return <p className="se-note">El historial de versiones publicadas está disponible al entrar con una cuenta de editora del sitio.</p>;
  if (!versions) return <p className="se-note" role="status">Cargando versiones…</p>;
  if (!versions.length) return <p className="se-note">Todavía no hay versiones publicadas.</p>;
  return (
    <ol className="se-hist">
      {versions.map((v) => (
        <li key={v.version}>
          <div><b>Versión {v.version}</b><span>{fmtDate(v.publishedAt)}</span><span className="se-mono" title={v.publishedBy ?? ''}>{v.publishedBy ? `por ${v.publishedBy.slice(0, 8)}` : 'autor desconocido'}</span></div>
          <button type="button" className="se-b ghost sm" onClick={() => onRestore(v)}>Restaurar en el borrador</button>
        </li>
      ))}
    </ol>
  );
}

/* ---------------- Confirmación (diálogo nativo: foco atrapado y Esc) ---------------- */
function Confirm({ open, title, confirmLabel, danger, onConfirm, onCancel, children }: { open: boolean; title: string; confirmLabel: string; danger?: boolean; onConfirm: () => void; onCancel: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const hid = useId();
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="se-dialog" aria-labelledby={hid} onCancel={(e) => { e.preventDefault(); onCancel(); }}>
      <h2 id={hid}>{title}</h2>
      <div className="se-dialog-body">{children}</div>
      <div className="se-dialog-actions">
        <button type="button" className="se-b ghost" onClick={onCancel} autoFocus>Cancelar</button>
        <button type="button" className={`se-b ${danger ? 'danger' : 'primary'}`} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  );
}
