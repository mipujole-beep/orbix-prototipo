import { useEffect, useMemo, useRef, useState } from 'react';
import { Db } from './data';
import { Lang } from './i18n';

export type View = 'panel' | 'group' | 'chart' | 'powers' | 'pilot' | 'learn' | 'audit' | 'settings';

const TOUR_KEY = 'orbix-tour-seen-v1';
export function tourSeen(): boolean { try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return true; } }
function markTourSeen() { try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* ignore */ } }

interface Step { view: View; es: [string, string]; en: [string, string] }
const STEPS: Step[] = [
  { view: 'panel', es: ['La ficha viva', 'Cada sociedad en una sola página: qué está en orden, qué hay que atender y por qué. Los colores salen de los datos y de su evidencia, no de una opinión.'], en: ['The live record', 'Each company on one page: what is in order, what needs attention and why.'] },
  { view: 'chart', es: ['El Corporate Chart', 'Quién es dueño de quién, con porcentajes directos e indirectos y el beneficiario controlador calculado por cadena. Haga clic en una sociedad para abrir su ficha.'], en: ['The Corporate Chart', 'Who owns whom, with direct and indirect stakes and the beneficial owner traced through the chain.'] },
  { view: 'pilot', es: ['El Lector IA', 'Suba un PDF o una foto de una escritura o póliza. La IA propone cada dato con su cita literal; si no hay cita, se descarta. Una persona aprueba antes de guardar. Pruebe con la póliza sintética de ejemplo.'], en: ['The AI reader', 'Upload a deed. The AI proposes each field with a literal quote; no quote, no field. A human approves.'] },
  { view: 'powers', es: ['Poderes', 'Quién puede firmar, con qué facultades y hasta cuándo: vigente, por vencer, vencido o revocado.'], en: ['Powers', 'Who can sign, with which faculties and until when.'] },
  { view: 'audit', es: ['Bitácora', 'Cada cambio queda registrado con fecha y autor. Todo se exporta a Excel con un clic. Pulse ⌘K (o Ctrl K) para saltar a cualquier sociedad.'], en: ['Audit log', 'Every change is recorded. Export to Excel in one click. Press ⌘K (Ctrl K) to jump anywhere.'] },
];

/** Recorrido guiado de 5 pasos para quien ve la app por primera vez (jueces). */
export function Tour({ lang, go, onClose }: { lang: Lang; go: (v: View) => void; onClose: () => void }) {
  const [i, setI] = useState(0);
  const s = STEPS[i];
  const [title, body] = lang === 'es' ? s.es : s.en;
  const close = () => { markTourSeen(); onClose(); };
  useEffect(() => { go(s.view); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, STEPS.length - 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const last = i === STEPS.length - 1;
  return (
    <aside className="tour" role="dialog" aria-label={lang === 'es' ? 'Recorrido guiado' : 'Guided tour'} aria-live="polite">
      <div className="tour-top"><span className="tour-k">{lang === 'es' ? 'Recorrido' : 'Tour'} · {i + 1}/{STEPS.length}</span><button className="tour-x" onClick={close} aria-label={lang === 'es' ? 'Cerrar recorrido' : 'Close tour'}>×</button></div>
      <h3>{title}</h3>
      <p>{body}</p>
      <div className="tour-bar" aria-hidden>{STEPS.map((_, n) => <span key={n} className={n <= i ? 'on' : ''} />)}</div>
      <div className="tour-actions">
        {i > 0 ? <button className="link" onClick={() => setI(i - 1)}>{lang === 'es' ? '← Anterior' : '← Back'}</button> : <button className="link" onClick={close}>{lang === 'es' ? 'Omitir' : 'Skip'}</button>}
        <button className="btn-s" autoFocus onClick={() => (last ? close() : setI(i + 1))}>{last ? (lang === 'es' ? 'Listo, a explorar' : 'Done') : (lang === 'es' ? 'Siguiente →' : 'Next →')}</button>
      </div>
    </aside>
  );
}

interface Item { label: string; hint: string; run: () => void }
/** Buscador rápido (⌘K / Ctrl K): salta a cualquier sociedad o sección. */
export function Palette({ db, lang, nav, go, open, onClose }: { db: Db; lang: Lang; nav: [View, string][]; go: (v: View) => void; open: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const items = useMemo<Item[]>(() => {
    const all: Item[] = [
      ...db.entities.map((e) => ({ label: e.name, hint: `${lang === 'es' ? 'Sociedad' : 'Company'} · ${e.jurisdiction}`, run: () => open(e.id) })),
      ...nav.map(([v, l]) => ({ label: l, hint: lang === 'es' ? 'Sección' : 'Section', run: () => go(v) })),
      ...db.parties.map((p) => ({ label: p.name, hint: lang === 'es' ? 'Persona · ver en Corporate Chart' : 'Person · see chart', run: () => go('chart') })),
    ];
    const n = norm(q.trim());
    return n ? all.filter((it) => norm(it.label + ' ' + it.hint).includes(n)).slice(0, 8) : all.slice(0, 8);
  }, [q, db, lang, nav]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (it?: Item) => { if (!it) return; it.run(); onClose(); };
  return (
    <div className="pal-back" onMouseDown={onClose}>
      <div className="pal" role="dialog" aria-label={lang === 'es' ? 'Buscar' : 'Search'} onMouseDown={(e) => e.stopPropagation()}>
        <input ref={input} value={q} placeholder={lang === 'es' ? 'Buscar sociedad, persona o sección…' : 'Search company, person or section…'}
          onChange={(e) => { setQ(e.target.value); setSel(0); }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, items.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
            if (e.key === 'Enter') pick(items[sel]);
          }} aria-activedescendant={`pal-${sel}`} />
        <ul role="listbox">
          {items.map((it, n) => <li key={it.label + n} id={`pal-${n}`} role="option" aria-selected={n === sel} className={n === sel ? 'on' : ''} onMouseEnter={() => setSel(n)} onClick={() => pick(it)}><span>{it.label}</span><small>{it.hint}</small></li>)}
          {!items.length && <li className="pal-empty">{lang === 'es' ? 'Sin resultados' : 'No results'}</li>}
        </ul>
        <div className="pal-foot"><kbd>↑</kbd><kbd>↓</kbd> {lang === 'es' ? 'moverse' : 'move'} · <kbd>Enter</kbd> {lang === 'es' ? 'abrir' : 'open'} · <kbd>Esc</kbd> {lang === 'es' ? 'cerrar' : 'close'}</div>
      </div>
    </div>
  );
}
