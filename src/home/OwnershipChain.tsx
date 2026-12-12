import { useEffect, useState } from 'react';
import type { Lang } from '../i18n';
import { makeTx, pct, reducedMotion, useReveal } from './util';

const NODES = [
  { name: 'Persona Ficticia A', form: ['persona física', 'individual'] },
  { name: 'Grupo Ejemplo', form: ['S.A.P.I. de C.V.', 'S.A.P.I. de C.V.'] },
  { name: 'Tech', form: ['S.A.P.I. de C.V.', 'S.A.P.I. de C.V.'] },
  { name: 'Logística', form: ['S.A. de C.V.', 'S.A. de C.V.'] },
];
const SOURCES: [string, string][] = [
  ['Libro de accionistas (ficticio), p. 2', 'Share register (fictitious), p. 2'],
  ['Acta de asamblea (ficticia), p. 3', 'Shareholders’ minutes (fictitious), p. 3'],
  ['Escritura ficticia, p. 5', 'Fictitious deed, p. 5'],
];
const parse = (s: string) => { const t = s.trim().replace(',', '.'); if (t === '' || !/^\d+(\.\d+)?$/.test(t)) return NaN; const n = Number(t); return n >= 0 && n <= 100 ? n : NaN; };

export default function OwnershipChain({ lang }: { lang: Lang }) {
  const tx = makeTx(lang);
  const [ref, rv] = useReveal<HTMLDivElement>();
  const [vals, setVals] = useState(['70', '51', '80']);
  const [lit, setLit] = useState(0);
  // Los eslabones se encienden uno a uno la primera vez que la cadena entra en pantalla.
  useEffect(() => {
    if (rv !== 'seen') return;
    if (reducedMotion()) { setLit(3); return; }
    const ts = [1, 2, 3].map((k) => window.setTimeout(() => setLit(k), 150 + k * 320));
    return () => ts.forEach(clearTimeout);
  }, [rv]);
  const nums = vals.map(parse);
  const ok = nums.every((n) => !Number.isNaN(n));
  const result = ok ? nums.reduce((a, n) => (a * n) / 100, 100) : NaN;

  return (
    <section className="hm-sec hm-ch" aria-labelledby="hm-ch-h">
      <div className="hm-split">
        <h2 id="hm-ch-h" className="hm-h2">{tx('De la sociedad a la persona, paso a paso.', 'From the company to the person, step by step.')}</h2>
        <p className="hm-lead">{tx('Participaciones directas e indirectas, multiplicadas a lo largo de la cadena, con la fuente de cada eslabón.', 'Direct and indirect stakes, multiplied along the chain, with the source of each link.')}</p>
      </div>

      <div ref={ref} className={`ch-panel lit-${lit}`}>
        <span className="ch-fict">{tx('Cadena ficticia', 'Fictitious chain')}</span>
        <ol className="ch-row">
          {NODES.map((n, i) => (
            <li key={n.name} className={`ch-step ${i <= lit ? 'on' : ''}`}>
              <div className="ch-node"><b>{n.name}</b><small>{tx(n.form[0], n.form[1])}</small></div>
              {i < 3 && (
                <div className={`ch-link ${i < lit ? 'on' : ''} ${Number.isNaN(nums[i]) ? 'bad' : ''}`}>
                  <label>
                    <span className="hm-sr">{tx(`Participación de ${n.name} en ${NODES[i + 1].name}, en por ciento`, `${n.name}’s stake in ${NODES[i + 1].name}, percent`)}</span>
                    <input type="number" inputMode="decimal" min={0} max={100} step={0.01} value={vals[i]}
                      aria-invalid={Number.isNaN(nums[i])} aria-describedby={Number.isNaN(nums[i]) ? `ch-err-${i}` : undefined}
                      onChange={(e) => setVals(vals.map((v, k) => (k === i ? e.target.value : v)))} />
                    <span aria-hidden="true">%</span>
                  </label>
                  <small className="ch-src">{tx(SOURCES[i][0], SOURCES[i][1])}</small>
                  {Number.isNaN(nums[i]) && <small id={`ch-err-${i}`} className="ch-err">{tx('Entre 0 y 100', 'Between 0 and 100')}</small>}
                </div>
              )}
            </li>
          ))}
        </ol>

        <div className="ch-math" aria-live="polite">
          <p className="ch-eq">
            {nums.map((n, i) => (
              <span key={i} className={`ch-term ${i < lit ? 'on' : ''}`}>{i > 0 && <span className="op"> × </span>}{Number.isNaN(n) ? '—' : pct(n)}</span>
            ))}
            <span className={`ch-term res ${lit >= 3 ? 'on' : ''}`}><span className="op"> = </span><b>{ok ? pct(result) : '—'}</b></span>
          </p>
          <p className="ch-read">{ok
            ? tx(`Persona Ficticia A tiene, de forma indirecta, ${pct(result)} de Logística.`, `Persona Ficticia A indirectly holds ${pct(result)} of Logística.`)
            : tx('Corrige el porcentaje marcado: debe estar entre 0 y 100.', 'Fix the marked percentage: it must be between 0 and 100.')}</p>
          <p className="ch-law">{tx('La determinación la revisa y aprueba un abogado.', 'A lawyer reviews and approves the determination.')}</p>
        </div>
      </div>
    </section>
  );
}
