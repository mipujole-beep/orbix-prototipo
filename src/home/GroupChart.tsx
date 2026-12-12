import { useEffect, useState } from 'react';
import type { Lang } from '../i18n';
import { makeTx, num } from './util';
import { useSiteText } from '../site/context';

export type Mode = 'own' | 'sign' | 'due';
interface N { id: string; name: string; form: string; x: number; y: number; parent?: string; pct?: number; signer: string; due?: [string, string] }

// Grupo de ejemplo (ficticio) para la ilustración interactiva.
const NODES: N[] = [
  { id: 'g', name: 'Grupo Ejemplo', form: 'S.A.P.I. de C.V.', x: 260, y: 46, signer: 'A. Ruiz' },
  { id: 'c', name: 'Comercial', form: 'S.A. de C.V.', x: 90, y: 176, parent: 'g', pct: 100, signer: 'L. Soto' },
  { id: 's', name: 'Servicios', form: 'S. de R.L.', x: 260, y: 176, parent: 'g', pct: 60, signer: 'M. Paz', due: ['Gerentes por renovar', 'Managers up for renewal'] },
  { id: 't', name: 'Tech', form: 'S.A.P.I. de C.V.', x: 430, y: 176, parent: 'g', pct: 51, signer: 'A. Ruiz', due: ['Poder vence en 45 días', 'Power expires in 45 days'] },
  { id: 'l', name: 'Logística', form: 'S.A. de C.V.', x: 430, y: 306, parent: 't', pct: 80, signer: 'J. Vela' },
];
const byId = (id: string) => NODES.find((n) => n.id === id)!;
const chain = (id: string): N[] => { const out: N[] = []; let n: N | undefined = byId(id); while (n) { out.push(n); n = n.parent ? byId(n.parent) : undefined; } return out; };
const W = 132, H = 52;
const fmt = (n: number) => num(n, 1);

export default function GroupChart({ lang, mode, setMode, sel, setSel }: { lang: Lang; mode: Mode; setMode: (m: Mode) => void; sel: string; setSel: (s: string) => void }) {
  const tx = makeTx(lang);
  const { t, e } = useSiteText(lang);
  const [touch, setTouch] = useState(false);
  useEffect(() => { setTouch(!!window.matchMedia && window.matchMedia('(hover: none)').matches); }, []);
  const path = chain(sel);
  const onPath = new Set(path.map((n) => n.id));
  const pcts = path.filter((n) => n.pct !== undefined).map((n) => n.pct!);
  const indirect = pcts.reduce((a, p) => a * p / 100, 100);
  const s = byId(sel);
  const order = [...pcts].reverse().map(fmt).join(' % × ');
  const caption = mode === 'own'
    ? (sel === 'g' ? tx('Grupo Ejemplo es la sociedad controladora.', 'Grupo Ejemplo is the holding company.')
      : pcts.length > 1 ? tx(`Grupo Ejemplo tiene ${fmt(indirect)} % de ${s.name}, de forma indirecta (${order} %).`, `Grupo Ejemplo owns ${fmt(indirect)} % of ${s.name} indirectly (${order} %).`)
      : tx(`Grupo Ejemplo tiene ${fmt(indirect)} % de ${s.name}.`, `Grupo Ejemplo owns ${fmt(indirect)} % of ${s.name}.`))
    : mode === 'sign' ? tx(`En ${s.name} firma ${s.signer}, con poder vigente.`, `${s.signer} signs for ${s.name}, with a current power.`)
    : s.due ? `${s.name}: ${lang === 'es' ? s.due[0] : s.due[1]}.` : tx(`${s.name} no tiene nada por vencer.`, `Nothing is due at ${s.name}.`);

  // Aristas de la cadena seleccionada, de la controladora hacia abajo (para trazarlas en orden).
  const litEdges = [...path].reverse().filter((n) => n.parent);
  const ownVal = sel === 'g' ? tx('Es la controladora', 'It is the holding company') : `${fmt(indirect)} %`;
  const ownNote = sel === 'g' ? '' : pcts.length > 1 ? tx(`indirecta, ${order} %`, `indirect, ${order} %`) : tx('directa', 'direct');
  const shared = NODES.filter((n) => n.signer === s.signer && n.id !== s.id);
  const rows: [Mode, string, string, string][] = [
    ['own', tx('Del grupo', 'Group stake'), ownVal, ownNote],
    ['sign', tx('Firma', 'Signs'), s.signer, shared.length ? tx(`también en ${shared.map((n) => n.name).join(', ')}`, `also at ${shared.map((n) => n.name).join(', ')}`) : tx('poder vigente', 'current power')],
    ['due', tx('Por vencer', 'Due'), s.due ? (lang === 'es' ? s.due[0] : s.due[1]) : tx('Nada pendiente', 'Nothing pending'), ''],
  ];

  return (
    <figure id="hm-chart" className={`hm-chart m-${mode}`}>
      <div className="hm-stamp">
        <span {...e('hero.stamp')}>{t('hero.stamp')}</span>
        <span {...e('hero.asOf')}>{t('hero.asOf')}</span>
      </div>
      <svg viewBox="0 0 520 340" role="group" aria-label={tx('Organigrama de ejemplo. Elige una sociedad.', 'Sample group chart. Choose a company.')}>
        {NODES.filter((n) => n.parent).map((n) => {
          const p = byId(n.parent!);
          const lit = mode === 'own' && onPath.has(n.id) && onPath.has(p.id);
          return (
            <g key={n.id} className={`hm-edge ${lit ? 'lit' : ''}`}>
              <path d={edgePath(n)} />
              <text x={n.x + 7} y={n.y - H / 2 - 9}>{n.pct}%</text>
            </g>
          );
        })}
        {mode === 'own' && litEdges.map((n, i) => (
          <path key={`${sel}-${n.id}`} className="hm-trace" d={edgePath(n)} pathLength={1} style={{ animationDelay: `${i * 70}ms` }} />
        ))}
        <text x="22" y="322" className="hm-hint" aria-hidden="true" {...e(touch ? 'hero.hintTouch' : 'hero.hintHover')}>{touch ? t('hero.hintTouch') : t('hero.hintHover')}</text>
        {NODES.map((n) => {
          const hot = mode === 'due' ? !!n.due : mode === 'own' ? onPath.has(n.id) : n.signer === s.signer;
          const sub = mode === 'sign' ? `${tx('Firma', 'Signs')}: ${n.signer}` : n.form;
          return (
            <g key={n.id} className={`hm-node ${n.id === sel ? 'sel' : ''} ${hot ? 'hot' : 'dim'} ${n.id === 'g' ? 'root' : ''}`} transform={`translate(${n.x - W / 2},${n.y - H / 2})`}
              tabIndex={0} role="button" aria-pressed={n.id === sel} aria-label={`${n.name}, ${n.form}`}
              onClick={() => setSel(n.id)} onMouseEnter={() => setSel(n.id)} onFocus={() => setSel(n.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(n.id); } }}>
              <rect width={W} height={H} rx="9" />
              <text x="13" y="22" className="nm">{n.name}</text>
              <text x="13" y="39" className="sb">{sub}</text>
              {mode === 'due' && n.due && <rect x={W - 18} y="10" width="8" height="8" rx="1.5" className="alert" />}
            </g>
          );
        })}
      </svg>
      <figcaption className="hm-card">
        <p className="hm-card-h"><span className="nm">{s.name}</span>, <em>{s.form}</em></p>
        <dl>
          {rows.map(([m, label, val, note]) => (
            <div key={m} className={`hm-row ${mode === m ? 'on' : ''}`} onMouseEnter={() => setMode(m)}>
              <dt>{label}</dt>
              <dd><span className={m === 'due' && s.due ? 'warn' : ''}>{val}</span>{note && <small>{note}</small>}</dd>
            </div>
          ))}
        </dl>
        <span className="hm-sr" aria-live="polite">{caption}</span>
      </figcaption>
    </figure>
  );
}

function edgePath(n: N) {
  const p = byId(n.parent!);
  const midY = p.y + H / 2 + (n.y - p.y - H) / 2;
  return `M${p.x} ${p.y + H / 2} V${midY} H${n.x} V${n.y - H / 2}`;
}
