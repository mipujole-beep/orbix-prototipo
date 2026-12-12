import { useState } from 'react';
import type { Lang } from '../i18n';
import { makeTx } from './util';

type FState = 'prop' | 'ok' | 'fix';
interface F { id: string; field: [string, string]; value: [string, string]; page: number }
const FIELDS: F[] = [
  { id: 'soc', field: ['Sociedad', 'Company'], value: ['Comercial, S.A. de C.V.', 'Comercial, S.A. de C.V.'], page: 1 },
  { id: 'org', field: ['Otorga', 'Granted by'], value: ['Consejo de administración', 'Board of directors'], page: 2 },
  { id: 'apo', field: ['Apoderado', 'Attorney-in-fact'], value: ['Persona Ficticia B', 'Persona Ficticia B'], page: 3 },
  { id: 'fac', field: ['Facultades', 'Authority'], value: ['Actos de administración, sin dominio', 'Acts of administration, no ownership acts'], page: 3 },
  { id: 'vig', field: ['Vigencia', 'Term'], value: ['Dos años desde el otorgamiento', 'Two years from execution'], page: 4 },
];

export default function DeedReader({ lang }: { lang: Lang }) {
  const tx = makeTx(lang);
  const [cur, setCur] = useState('apo');
  const [st, setSt] = useState<Record<string, FState>>({});
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const f = FIELDS.find((x) => x.id === cur)!;
  const s = st[cur] ?? 'prop';
  const value = edits[cur] ?? tx(f.value[0], f.value[1]);
  const pick = (id: string) => { if (id !== cur) { setCur(id); setEditing(false); } };

  // Frase resaltada: es la cita que respalda el dato.
  const m = (id: string, children: React.ReactNode) => (
    <mark key={id} tabIndex={0} role="button" aria-pressed={cur === id} className={`dr-m ${cur === id ? 'on' : ''} st-${st[id] ?? 'prop'}`}
      onMouseEnter={() => pick(id)} onFocus={() => pick(id)} onClick={() => pick(id)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(id); } }}>{children}</mark>
  );
  const quotes: Record<string, string> = {
    soc: tx('…en representación de COMERCIAL, S.A. DE C.V.…', '…on behalf of COMERCIAL, S.A. DE C.V.…'),
    org: tx('…por acuerdo del Consejo de Administración…', '…by resolution of the Board of Directors…'),
    apo: tx('…a favor de PERSONA FICTICIA B…', '…in favour of PERSONA FICTICIA B…'),
    fac: tx('…poder general para actos de administración, sin que ello comprenda actos de dominio…', '…general power for acts of administration, without this including acts of ownership…'),
    vig: tx('…por un plazo de dos años contados a partir de su otorgamiento…', '…for a term of two years from its execution…'),
  };
  const stLabel = (x: FState) => (x === 'prop' ? tx('Propuesto por la IA', 'Proposed by AI') : x === 'ok' ? tx('Aprobado por una persona', 'Approved by a person') : tx('Corregido por una persona', 'Corrected by a person'));

  return (
    <section className="hm-sec hm-dr" aria-labelledby="hm-dr-h">
      <div className="hm-split">
        <h2 id="hm-dr-h" className="hm-h2">{tx('La IA propone. Una persona aprueba.', 'AI proposes. A person approves.')}</h2>
        <p className="hm-lead">{tx('Orbix propone cada dato con la cita del texto. Sin cita, no hay propuesta. Nada se guarda sin aprobación.', 'Orbix proposes each fact with a quote from the text. No quote, no proposal. Nothing is saved without approval.')}</p>
      </div>

      <div className="dr-grid">
        <article className="dr-deed" lang="es" aria-label={tx('Extracto de una escritura ficticia', 'Excerpt from a fictitious deed')}>
          <header><span>{tx('Escritura ficticia', 'Fictitious deed')}</span><span>{tx('Extracto · el texto está en español', 'Excerpt · text in Spanish')}</span></header>
          <p className="dr-pg">— p. 1 —</p>
          <p>Ante la Notaría Ficticia número cero, comparecen los señores que se indican a otorgar el presente instrumento {m('soc', 'en representación de COMERCIAL, S.A. DE C.V.')}, sociedad del grupo denominado Grupo Ejemplo, quienes declaran bajo protesta de decir verdad…</p>
          <p className="dr-pg">— p. 2 —</p>
          <p>Que {m('org', 'por acuerdo del Consejo de Administración')} adoptado en sesión celebrada para tal efecto, se resolvió otorgar el poder que más adelante se detalla…</p>
          <p className="dr-pg">— p. 3 —</p>
          <p>Se otorga {m('apo', 'a favor de PERSONA FICTICIA B')} un {m('fac', 'poder general para actos de administración, sin que ello comprenda actos de dominio')}, el cual podrá ejercer ante toda clase de personas y autoridades…</p>
          <p className="dr-pg">— p. 4 —</p>
          <p>El presente poder se otorga {m('vig', 'por un plazo de dos años contados a partir de su otorgamiento')}, salvo revocación anterior…</p>
        </article>

        <aside className="dr-card" aria-live="polite">
          <p className="dr-k">{tx(f.field[0], f.field[1])}</p>
          {editing ? (
            <form className="dr-edit" onSubmit={(e) => { e.preventDefault(); setSt({ ...st, [cur]: 'fix' }); setEditing(false); }}>
              <label className="hm-sr" htmlFor="dr-in">{tx('Valor corregido', 'Corrected value')}</label>
              <input id="dr-in" autoFocus value={value} onChange={(e) => setEdits({ ...edits, [cur]: e.target.value })} />
              <div className="dr-btns">
                <button type="submit" className="hm-btn sm">{tx('Guardar corrección', 'Save correction')}</button>
                <button type="button" className="hm-link" onClick={() => setEditing(false)}>{tx('Cancelar', 'Cancel')}</button>
              </div>
            </form>
          ) : <p className="dr-v">{value}</p>}
          <blockquote className="dr-q">«{quotes[cur]}»<cite>{tx('Escritura ficticia', 'Fictitious deed')}, p. {f.page}</cite></blockquote>
          <p className={`dr-st st-${s}`}><i aria-hidden="true" />{stLabel(s)}</p>
          {!editing && <div className="dr-btns">
            <button type="button" className="hm-btn sm" disabled={s === 'ok'} onClick={() => setSt({ ...st, [cur]: 'ok' })}>{tx('Aprobar', 'Approve')}</button>
            <button type="button" className="hm-btn sm ghost" onClick={() => setEditing(true)}>{tx('Corregir', 'Correct')}</button>
          </div>}
          <p className="hm-note">{tx('Simulación: aquí no se guarda nada. Pasa el cursor o el foco por las frases resaltadas.', 'Simulation: nothing is saved here. Hover or focus the highlighted phrases.')}</p>
          <p className="dr-none"><b>{tx('Duración de la sociedad', 'Company duration')}</b> — {tx('sin propuesta: este extracto no lo dice.', 'no proposal: this excerpt does not say.')}</p>
        </aside>
      </div>
    </section>
  );
}
