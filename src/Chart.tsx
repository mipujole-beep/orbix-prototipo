import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Db, Entity, complianceMatrix, fmtPct, holdingFraction, nameOf, organStatus, ownershipChains, powerLifecycle, capitalReconciles, TODAY } from './data';
import { Lang } from './i18n';
import { getSettings } from './settings';

type Layer = 'capital' | 'admin' | 'vig' | 'reps' | 'bc' | 'cumpl';
interface Pt { x: number; y: number }
interface Box { top: Pt; bottom: Pt; l: number; r: number; cy: number }
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fdate = (d: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d; const [y, m, dd] = d.split('-').map(Number); return `${dd} ${MES[m - 1]} ${y}`; };
const money = (n: number) => '$' + n.toLocaleString('es-MX', { maximumFractionDigits: 0 });

/** Corporate Chart: organigrama del grupo con capas de información y explicación paso a paso del beneficiario controlador. */
export default function Chart({ db, lang, onOpen }: { db: Db; lang: Lang; onOpen: (id: string) => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const [mode, setMode] = useState<'estructura' | 'bc'>('estructura');
  return (
    <div>
      <div className="seg-ctl" role="tablist">
        <button role="tab" aria-selected={mode === 'estructura'} className={mode === 'estructura' ? 'on' : ''} onClick={() => setMode('estructura')}>{tx('Estructura del grupo', 'Group structure')}</button>
        <button role="tab" aria-selected={mode === 'bc'} className={mode === 'bc' ? 'on' : ''} onClick={() => setMode('bc')}>{tx('Beneficiario controlador, paso a paso', 'Beneficial owner, step by step')}</button>
      </div>
      {mode === 'estructura' ? <Structure db={db} lang={lang} onOpen={onOpen} /> : <BcSteps db={db} lang={lang} onOpen={onOpen} />}
    </div>
  );
}

// ---------------------------------------------------------------- Estructura
function Structure({ db, lang, onOpen }: { db: Db; lang: Lang; onOpen: (id: string) => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const LAYERS: [Layer, string][] = [['capital', tx('Capital', 'Capital')], ['admin', tx('Administración', 'Management')], ['vig', tx('Vigilancia', 'Oversight')], ['reps', tx('Representantes', 'Representatives')], ['bc', tx('Beneficiario controlador', 'Beneficial owner')], ['cumpl', tx('Cumplimiento', 'Compliance')]];
  const [on, setOn] = useState<Set<Layer>>(new Set(['capital', 'admin', 'bc', 'cumpl']));
  const [hover, setHover] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const [pos, setPos] = useState<Record<string, Box>>({});
  const [size, setSize] = useState({ w: 0, h: 0 });

  const depth = useMemo(() => {
    const memo: Record<string, number> = {};
    const f = (id: string, seen: string[] = []): number => {
      if (memo[id] !== undefined) return memo[id];
      if (seen.includes(id)) return 0;
      const os = db.holdings.filter((h) => h.ownedId === id).map((h) => h.ownerId);
      return (memo[id] = os.length ? 1 + Math.max(...os.map((o) => f(o, [...seen, id]))) : db.entities.some((e) => e.id === id) ? 1 : 0);
    };
    db.entities.forEach((e) => f(e.id));
    // los dueños finales se colocan justo arriba de la sociedad más alta en la que participan
    db.parties.forEach((p) => { const ds = db.holdings.filter((h) => h.ownerId === p.id).map((h) => memo[h.ownedId] ?? 1); memo[p.id] = ds.length ? Math.max(0, Math.min(...ds) - 1) : 0; });
    return memo;
  }, [db]);
  const levels = useMemo(() => {
    const ids = [...db.parties.map((p) => p.id), ...db.entities.map((e) => e.id)];
    const m: string[][] = []; ids.forEach((id) => { (m[depth[id]] ??= []).push(id); }); return m.filter(Boolean);
  }, [db, depth]);

  useLayoutEffect(() => {
    const measure = () => {
      const w = wrap.current; if (!w) return;
      const b = w.getBoundingClientRect(); const p: typeof pos = {};
      for (const [id, el] of Object.entries(refs.current)) { if (!el) continue; const r = el.getBoundingClientRect(); const cx = r.left - b.left + r.width / 2; p[id] = { top: { x: cx, y: r.top - b.top }, bottom: { x: cx, y: r.bottom - b.top }, l: r.left - b.left, r: r.right - b.left, cy: r.top - b.top + Math.min(r.height / 2, 40) }; }
      setPos(p); setSize({ w: b.width, h: b.height });
    };
    measure();
    const ro = new ResizeObserver(measure); if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [levels, on]);

  const related = useMemo(() => {
    if (!hover) return null;
    const s = new Set<string>([hover]);
    const up = (id: string) => db.holdings.filter((h) => h.ownedId === id).forEach((h) => { if (!s.has(h.ownerId)) { s.add(h.ownerId); up(h.ownerId); } });
    const down = (id: string) => db.holdings.filter((h) => h.ownerId === id).forEach((h) => { if (!s.has(h.ownedId)) { s.add(h.ownedId); down(h.ownedId); } });
    up(hover); down(hover); return s;
  }, [db, hover]);
  const toggle = (l: Layer) => setOn((s) => { const n = new Set(s); if (n.has(l)) n.delete(l); else n.add(l); return n; });

  return (
    <>
      <div className="layers">
        <span className="muted">{tx('Mostrar en cada sociedad:', 'Show on each company:')}</span>
        {LAYERS.map(([k, label]) => <label key={k} className={`layer ${on.has(k) ? 'on' : ''}`}><input type="checkbox" checked={on.has(k)} onChange={() => toggle(k)} />{label}</label>)}
      </div>
      <div className="org" ref={wrap}>
        <svg className="org-svg" width={size.w} height={size.h} aria-hidden="true">
          <defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#b7aec3" /></marker></defs>
          {(() => { let railL = 0, railR = 0; return db.holdings.map((h) => {
            const A = pos[h.ownerId], B = pos[h.ownedId]; if (!A || !B || A.l === undefined || B.l === undefined) return null;
            const f = holdingFraction(db, h);
            const span = (depth[h.ownedId] ?? 1) - (depth[h.ownerId] ?? 0);
            const dim = related && !(related.has(h.ownerId) && related.has(h.ownedId));
            let d: string, lx: number, ly: number;
            if (span <= 1) {
              const a = A.bottom, b = B.top, my = (a.y + b.y) / 2;
              d = `M${a.x},${a.y} C${a.x},${my} ${b.x},${my} ${b.x},${b.y - 2}`; lx = (a.x + b.x) / 2; ly = my;
            } else {
              // vínculo que salta niveles: se lleva por un carril lateral para no cruzar las fichas
              const right = railR <= railL;
              const k = right ? railR++ : railL++;
              const x0 = right ? A.r : A.l, x1 = right ? B.r : B.l;
              const rx = right ? Math.max(A.r, B.r) + 34 + 30 * k : Math.min(A.l, B.l) - 34 - 30 * k;
              const R = 10, sx = right ? 1 : -1;
              d = `M${x0},${A.cy} H${rx - sx * R} Q${rx},${A.cy} ${rx},${A.cy + R} V${B.cy - R} Q${rx},${B.cy} ${rx - sx * R},${B.cy} H${x1 + sx * 2}`;
              lx = rx; ly = (A.cy + B.cy) / 2;
            }
            return (
              <g key={h.id} className={`oe oe-${h.evidence} ${dim ? 'dim' : ''}`}>
                <path d={d} markerEnd="url(#arr)" />
                <g transform={`translate(${lx},${ly})`}><rect x={-27} y={-10} width={54} height={20} rx={10} /><text textAnchor="middle" dy={4}>{fmtPct(f).replace(' %', '%')}</text></g>
              </g>);
          }); })()}
        </svg>
        {levels.map((row, i) => (
          <div key={i} className="org-row">
            {row.map((id) => {
              const e = db.entities.find((x) => x.id === id);
              const dim = !!related && !related.has(id);
              const common = { ref: (el: HTMLElement | null) => { refs.current[id] = el; }, onMouseEnter: () => setHover(id), onMouseLeave: () => setHover(null) };
              if (!e) { const p = db.parties.find((x) => x.id === id)!; return <div key={id} {...common} className={`org-person ${p.kind} ${dim ? 'dim' : ''}`}><b>{p.name}</b><span>{p.kind === 'persona' ? tx('Persona física', 'Individual') : tx('Tercero sin identificar', 'Unidentified third party')}</span></div>; }
              return <EntityCard key={id} e={e} db={db} lang={lang} on={on} dim={dim} onOpen={onOpen} common={common} />;
            })}
          </div>))}
      </div>
      <p className="howto"><b>{tx('Cómo leer el organigrama.', 'How to read the chart.')}</b> {tx('Cada línea une a un accionista o socio con la sociedad en la que participa, y la cifra indica qué porcentaje del capital le corresponde. Una línea punteada significa que esa participación todavía no está respaldada por un documento; una línea rosada, que dos fuentes no coinciden. Al pasar el cursor sobre una sociedad se resaltan sus dueños y sus subsidiarias. Con las casillas de arriba puede elegir qué datos ver en cada ficha.', 'Each line joins a shareholder with the company it holds; the figure is the stake. Dotted means not yet backed by a document; pink means sources disagree. Hover a company to highlight its owners and subsidiaries. Use the boxes above to choose what each card shows.')}</p>
    </>
  );
}

function EntityCard({ e, db, lang, on, dim, onOpen, common }: { e: Entity; db: Db; lang: Lang; on: Set<Layer>; dim: boolean; onOpen: (id: string) => void; common: { ref: (el: HTMLElement | null) => void; onMouseEnter: () => void; onMouseLeave: () => void } }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const capital = e.classes.reduce((s, c) => s + c.units * Number(c.nominal), 0);
  const units = e.classes.reduce((s, c) => s + c.units, 0);
  const rec = capitalReconciles(db, e).ok;
  const b = organStatus(e.board), v = organStatus(e.oversight);
  const ps = db.powers.filter((p) => p.entityId === e.id).map((p) => powerLifecycle(p));
  const vig = ps.filter((s) => s === 'vigente').length;
  const matrix = complianceMatrix(db, e);
  const statusTx = (s: string, r: string) => !r ? tx('Sin plazo fijo', 'No fixed term') : s === 'vencido' ? tx(`Vencido desde ${fdate(r)}`, `overdue since ${fdate(r)}`) : tx(`Se renueva el ${fdate(r)}`, `renews ${fdate(r)}`);
  const act = { individual: tx('actúa en lo individual', 'acts alone'), colegiada: tx('decide en sesión', 'decides in session'), mancomunada: tx('firman en conjunto', 'sign jointly'), no_aplica: '' }[e.board.actuation];
  return (
    <article className={`org-card ${e.foreign ? 'foreign' : ''} ${dim ? 'dim' : ''}`} {...common}>
      <header><h3>{e.name.split(',')[0]}</h3><p>{e.form} · {e.jurisdiction.replace('México — ', '')}</p></header>
      <dl>
        {on.has('capital') && <div><dt>{tx('Capital', 'Capital')}</dt><dd>{money(capital)} en {units.toLocaleString('es-MX')} {tx('títulos', 'units')}{!rec && <span className="warn"> · {tx('no cuadra', 'does not reconcile')}</span>}</dd></div>}
        {on.has('admin') && <div><dt>{tx('Administración', 'Management')}</dt><dd>{e.board.type}{act ? `, ${act}` : ''}. <span className={b.status === 'vencido' ? 'bad' : b.status === 'por_renovar' ? 'warn' : ''}>{statusTx(b.status, b.renewal)}</span></dd></div>}
        {on.has('vig') && <div><dt>{tx('Vigilancia', 'Oversight')}</dt><dd>{e.oversight.actuation === 'no_aplica' && !e.oversight.members.length ? tx('No aplica o no registrada', 'N/A or not recorded') : <>{e.oversight.type}. <span className={v.status === 'vencido' ? 'bad' : v.status === 'por_renovar' ? 'warn' : ''}>{statusTx(v.status, v.renewal)}</span></>}</dd></div>}
        {on.has('reps') && <div><dt>{tx('Representantes', 'Representatives')}</dt><dd>{e.officers.length} {tx(e.officers.length === 1 ? 'directivo' : 'directivos', 'officers')}, {vig} {tx(vig === 1 ? 'poder vigente' : 'poderes vigentes', 'active powers')}{ps.length - vig > 0 ? `, ${ps.length - vig} ${tx('sin efecto', 'inactive')}` : ''}</dd></div>}
        {on.has('bc') && <div><dt>{tx('Beneficiario', 'Beneficial owner')}</dt><dd>{e.bc.length ? e.bc.map((x) => x.name).join(', ') : <span className="bad">{tx('Sin identificar', 'Not identified')}</span>}</dd></div>}
      </dl>
      {on.has('cumpl') && <div className="org-lights" title={matrix.map((r) => r.area).join(' · ')}>{matrix.map((r, i) => <span key={i} className={`s-${r.light}`} />)}<small>{matrix.filter((r) => r.light === 'ok').length} {tx('de', 'of')} {matrix.filter((r) => r.light !== 'no_evaluado').length} {tx('temas en orden', 'in order')}</small></div>}
      <button className="link" onClick={() => onOpen(e.id)}>{tx('Ver ficha completa', 'Open full record')}</button>
    </article>
  );
}

// ---------------------------------------------------------------- Beneficiario controlador
function BcSteps({ db, lang, onOpen }: { db: Db; lang: Lang; onOpen: (id: string) => void }) {
  const tx = (es: string, en: string) => (lang === 'es' ? es : en);
  const [id, setId] = useState('E1');
  const [th, setTh] = useState(getSettings().bcThreshold);
  const e = db.entities.find((x) => x.id === id) ?? db.entities[0];
  const short = e.name.split(',')[0];
  const direct = db.holdings.filter((h) => h.ownedId === e.id);
  const chains = ownershipChains(db, e.id).filter((c) => !c.cyclic && db.parties.some((p) => p.id === c.path[c.path.length - 1]));
  const totals = new Map<string, number>();
  chains.forEach((c) => { const top = c.path[c.path.length - 1]; totals.set(top, (totals.get(top) ?? 0) + c.fraction); });
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const kind = (pid: string) => db.parties.find((p) => p.id === pid)?.kind;
  const link = (from: string, to: string) => { const h = db.holdings.find((x) => x.ownerId === from && x.ownedId === to); return h ? fmtPct(holdingFraction(db, h)) : '?'; };

  return (
    <div className="bcs">
      <div className="tabs">{db.entities.map((x) => <button key={x.id} className={`tab ${x.id === e.id ? 'on' : ''}`} onClick={() => setId(x.id)}>{x.name.split(',')[0]}</button>)}</div>
      <p className="lead">{tx(`El beneficiario controlador es la persona física que, en última instancia, se beneficia de ${short} o la controla. Para encontrarlo seguimos la propiedad hacia arriba, eslabón por eslabón, hasta llegar a personas. El resultado es indicativo: la determinación final corresponde a una persona abogada, con el expediente y los criterios legales vigentes.`, `The beneficial owner is the individual who ultimately benefits from or controls ${short}. We follow ownership upwards, link by link, until we reach individuals. The result is indicative; a lawyer makes the final determination.`)}</p>

      <ol className="steps">
        <li>
          <h3>{tx('¿Quién es dueño directo?', 'Who are the direct owners?')}</h3>
          {direct.length ? <ul className="plain">{direct.map((h) => <li key={h.id}><span>{nameOf(db, h.ownerId)}</span><span className="dots" /><b>{fmtPct(holdingFraction(db, h))}</b></li>)}</ul> : <p className="muted">{tx('No hay accionistas registrados todavía.', 'No shareholders recorded yet.')}</p>}
        </li>
        <li>
          <h3>{tx('Seguimos cada cadena hasta una persona', 'Follow each chain to an individual')}</h3>
          <p>{tx('Cuando el dueño es otra sociedad, subimos un nivel más. La participación indirecta se obtiene multiplicando los porcentajes de cada eslabón. Cada renglón se lee de izquierda a derecha: la persona, las sociedades intermedias y, al final, cuánto le corresponde.', 'When the owner is a company, go one level up. Indirect stake = product of each link. Read each row left to right.')}</p>
          <div className="paths">{chains.map((c, i) => {
            const nodes = [...c.path].reverse();
            return (
              <div key={i} className={`path ${kind(nodes[0]) === 'externa' ? 'unknown' : ''}`}>
                {nodes.map((n, j) => <span key={j} className="path-step">{j > 0 && <span className="path-pct">{link(nodes[j - 1], n)}</span>}<span className={`path-node ${j === 0 ? 'who' : ''}`}>{nameOf(db, n).split(',')[0]}</span></span>)}
                <span className="path-res">{fmtPct(c.fraction)}</span>
              </div>);
          })}{!chains.length && <p className="muted">{tx('Ninguna cadena llega a personas.', 'No chains reach individuals.')}</p>}</div>
        </li>
        <li>
          <h3>{tx('Sumamos por persona y comparamos con un umbral', 'Add up per individual and compare to a threshold')}</h3>
          <p>{tx('Una misma persona puede llegar por varios caminos; por eso sumamos sus participaciones. Mueva el umbral para ver quién lo supera. El porcentaje aplicable todavía debe validarse jurídicamente.', 'One person may arrive by several paths, so we add them. Move the threshold. The applicable percentage is pending legal validation.')}</p>
          <label className="range">{tx('Umbral', 'Threshold')} <input type="range" min={5} max={50} step={5} value={th} onChange={(ev) => setTh(Number(ev.target.value))} /> <b>{th} %</b></label>
          <div className="bars-th">
            {rows.map(([pid, f]) => (
              <div key={pid} className="bt-row">
                <span className="bt-name">{nameOf(db, pid)}{kind(pid) === 'externa' && <small>{tx('No es una persona identificada', 'Not an identified individual')}</small>}</span>
                <span className="bt-track"><span className={`bt-fill ${kind(pid) === 'externa' ? 'unk' : f * 100 >= th ? 'over' : ''}`} style={{ width: `${f * 100}%` }} /><span className="bt-th" style={{ left: `${th}%` }} /></span>
                <b>{fmtPct(f)}</b>
              </div>))}
          </div>
          {rows.some(([pid]) => kind(pid) === 'externa') && <p className="note">{tx('Una parte del capital está en manos de un tercero sin identificar. Mientras no se sepa quién está detrás, esa porción no permite concluir nada.', 'Part of the capital is held by an unidentified third party; no conclusion can be drawn for that portion.')}</p>}
        </li>
        <li>
          <h3>{tx('Revisamos el control por otros medios y el expediente', 'Check control by other means and the file')}</h3>
          <p>{tx('La propiedad no es el único criterio: también puede ser beneficiario quien controla las decisiones, por ejemplo quien nombra a la mayoría del consejo, aunque no tenga acciones. Nunca se presume solo por ocupar un cargo en la administración.', 'Ownership is not the only test: control over decisions also counts. It is never presumed merely from holding a management role.')}</p>
          <ul className="plain">
            <li><span>{tx('Órgano de administración', 'Management body')}</span><span className="dots" /><span>{e.board.type}{e.board.members.length ? `: ${e.board.members.map((m) => m.name).join(', ')}` : ''}</span></li>
            <li><span>{tx('En el expediente', 'On file')}</span><span className="dots" />{e.bc.length ? <span>{e.bc.map((b) => `${b.name} (${b.basis.toLowerCase()})`).join('; ')}</span> : <span className="bad">{tx('Sin beneficiario controlador identificado', 'No beneficial owner identified')}</span>}</li>
          </ul>
          <button className="btn-o" onClick={() => onOpen(e.id)}>{tx('Ver ficha de la sociedad', 'Open company record')}</button>
        </li>
      </ol>
      <p className="small muted">{tx(`Corte al ${fdate(TODAY)}. Datos sintéticos.`, `As of ${fdate(TODAY)}. Synthetic data.`)}</p>
    </div>
  );
}
