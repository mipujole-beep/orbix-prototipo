import { useEffect, useState } from 'react';
import type { Lang } from '../i18n';
import { makeTx, reducedMotion, useReveal } from './util';

type K = 'prop' | 'rev' | 'ok' | 'wait';
const ROWS: { d: [string, string]; t: string; who: [string, string]; what: [string, string]; k: K }[] = [
  { d: ['03 dic 2026', '03 Dec 2026'], t: '10:02', who: ['IA', 'AI'], what: ['Propone «Apoderado: Persona Ficticia B», con cita de la p. 3', 'Proposes “Attorney-in-fact: Persona Ficticia B”, quoting p. 3'], k: 'prop' },
  { d: ['03 dic 2026', '03 Dec 2026'], t: '11:15', who: ['L. Soto', 'L. Soto'], what: ['Revisa la cita contra la escritura ficticia', 'Checks the quote against the fictitious deed'], k: 'rev' },
  { d: ['03 dic 2026', '03 Dec 2026'], t: '11:16', who: ['L. Soto', 'L. Soto'], what: ['Aprueba el dato; queda en la ficha de Comercial', 'Approves the fact; it goes into Comercial’s record'], k: 'ok' },
  { d: ['04 dic 2026', '04 Dec 2026'], t: '09:40', who: ['IA', 'AI'], what: ['Propone «Vigencia: dos años», con cita de la p. 4', 'Proposes “Term: two years”, quoting p. 4'], k: 'prop' },
  { d: ['04 dic 2026', '04 Dec 2026'], t: '09:41', who: ['Sistema', 'System'], what: ['Regla de aviso de vencimiento: en espera de revisión de abogado', 'Expiry warning rule: awaiting a lawyer’s review'], k: 'wait' },
];

export default function Ledger({ lang }: { lang: Lang }) {
  const tx = makeTx(lang);
  const [ref, rv] = useReveal<HTMLDivElement>();
  const [n, setN] = useState(rv === 'idle' ? ROWS.length : 0);
  // La bitácora se escribe una sola vez, renglón por renglón, al entrar en pantalla.
  useEffect(() => {
    if (rv === 'idle') return;
    if (rv === 'armed') { setN(0); return; }
    if (reducedMotion()) { setN(ROWS.length); return; }
    setN(0);
    const ts = ROWS.map((_, i) => window.setTimeout(() => setN(i + 1), 200 + i * 420));
    return () => ts.forEach(clearTimeout);
  }, [rv]);
  const kl = (k: K) => (k === 'prop' ? tx('Propuesto', 'Proposed') : k === 'rev' ? tx('Revisado', 'Reviewed') : k === 'ok' ? tx('Aprobado', 'Approved') : tx('Inactiva', 'Inactive'));
  const rules: [string, string][] = [
    [tx('La IA propone, una persona aprueba.', 'AI proposes, a person approves.'), tx('Cada propuesta llega con su cita. Quien aprueba puede corregirla.', 'Each proposal comes with its quote. Whoever approves can correct it.')],
    [tx('Las reglas legales se activan solo después de la revisión de un abogado.', 'Legal rules go live only after a lawyer reviews them.'), tx('Mientras tanto, quedan inactivas y se ven así.', 'Until then they stay inactive, and are shown as such.')],
    [tx('Cada cambio queda en la bitácora, con fecha y autor.', 'Every change is logged, with date and author.'), tx('Lo que propuso la IA y lo que decidió una persona, por separado.', 'What AI proposed and what a person decided, kept apart.')],
  ];

  return (
    <section className="hm-sec hm-lg" aria-labelledby="hm-lg-h">
      <div className="lg-rules">
        <h2 id="hm-lg-h" className="hm-h2">{tx('Reglas claras sobre los datos.', 'Clear rules about the data.')}</h2>
        <ul>
          {rules.map(([h, d]) => <li key={h}><b>{h}</b><span>{d}</span></li>)}
        </ul>
      </div>
      <div ref={ref} className="lg-sheet">
        <div className="lg-head"><span>{tx('Bitácora', 'Audit log')} · Comercial, S.A. de C.V.</span><span>{tx('Ficticio', 'Fictitious')}</span></div>
        <table>
          <caption className="hm-sr">{tx('Bitácora ficticia de cambios', 'Fictitious change log')}</caption>
          <thead><tr><th scope="col">{tx('Fecha', 'Date')}</th><th scope="col">{tx('Autor', 'Author')}</th><th scope="col">{tx('Cambio', 'Change')}</th><th scope="col">{tx('Estado', 'Status')}</th></tr></thead>
          <tbody>
            {ROWS.map((r, i) => (
              <tr key={i} className={i < n ? 'in' : 'out'} aria-hidden={i < n ? undefined : true}>
                <td className="lg-d"><span>{tx(r.d[0], r.d[1])}</span> <span>{r.t}</span></td>
                <td className={`lg-who ${r.k === 'prop' ? 'ai' : ''}`}>{tx(r.who[0], r.who[1])}</td>
                <td>{tx(r.what[0], r.what[1])}</td>
                <td><span className={`lg-k k-${r.k}`}>{kl(r.k)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
