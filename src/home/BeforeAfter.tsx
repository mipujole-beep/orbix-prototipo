import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n';
import { makeTx, reducedMotion } from './util';

// Cinco objetos sueltos (antes) que terminan como filas de una ficha (después). Posiciones en % del escenario.
interface Piece { id: string; b: [number, number, number, number, number]; a: [number, number, number, number] }
const PIECES: Piece[] = [
  { id: 'pdf', b: [3, 4, 42, 30, -4], a: [8, 25, 84, 12] },
  { id: 'xls', b: [52, 3, 45, 31, 3], a: [8, 39, 84, 12] },
  { id: 'act', b: [5, 41, 38, 24, 2], a: [8, 53, 84, 12] },
  { id: 'mail', b: [47, 39, 50, 25, -2], a: [8, 67, 84, 12] },
  { id: 'note', b: [24, 70, 40, 24, 4], a: [8, 81, 84, 12] },
];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ramp = (p: number, from: number, to: number) => clamp((p - from) / (to - from));

export default function BeforeAfter({ lang }: { lang: Lang }) {
  const tx = makeTx(lang);
  const stage = useRef<HTMLDivElement>(null);
  const shot = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  const [manual, setManual] = useState(false);

  // Ligado al desplazamiento (sin secuestrarlo): la posición del escenario en pantalla decide cuánto se ordena.
  useEffect(() => {
    if (manual) return;
    if (reducedMotion()) { setP(1); return; }
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = stage.current; if (!el) return;
      const vh = window.innerHeight || 800;
      const top = el.getBoundingClientRect().top;
      setP(clamp((vh * 0.85 - top) / (vh * 0.55)));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); };
  }, [manual]);

  const choose = (v: number) => { setManual(true); setP(v); };
  const seeResult = () => {
    choose(1);
    const el = shot.current; if (!el) return;
    el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
  };
  const after = p > 0.5;
  const vars = { '--p': p, '--a': 1 - ramp(p, 0.35, 0.6), '--b': ramp(p, 0.5, 0.8) } as React.CSSProperties;

  const loose: Record<string, React.ReactNode> = {
    pdf: <><span className="ba-tag">PDF</span><b>{tx('Escritura ficticia — Comercial.pdf', 'Fictitious deed — Comercial.pdf')}</b><i className="ba-lines" /></>,
    xls: <><span className="ba-file">accionistas_v3_final.xlsx</span>
      <table className="ba-sheet"><tbody>
        <tr><td>Grupo Ejemplo</td><td>99 %</td></tr>
        <tr><td>{tx('Otro socio', 'Other holder')}</td><td>?</td></tr>
        <tr className="bad"><td>{tx('Suma', 'Total')}</td><td>99 %</td></tr>
      </tbody></table></>,
    act: <><span className="ba-file">{tx('Actas / 2019–2026 /', 'Minutes / 2019–2026 /')}</span><span className="ba-small">acta_asamblea_escaneada (2).pdf</span><span className="ba-small">acta_final_FIRMADA.pdf</span></>,
    mail: <><span className="ba-small">{tx('De: Jurídico interno', 'From: In-house legal')}</span><b>{tx('¿Sigue vigente el poder de L. Soto?', 'Is L. Soto’s power still current?')}</b><span className="ba-small">{tx('Re: Re: Fwd: poderes', 'Re: Re: Fwd: powers')}</span></>,
    note: <><b>{tx('¿Renovar comisario?', 'Renew auditor?')}</b><span className="ba-small">{tx('ver con el despacho', 'check with the firm')}</span></>,
  };
  const rows: Record<string, [string, React.ReactNode, string]> = {
    pdf: [tx('Escritura constitutiva', 'Articles of incorporation'), tx('Comercial, S.A. de C.V.', 'Comercial, S.A. de C.V.'), tx('escritura ficticia, p. 1', 'fictitious deed, p. 1')],
    xls: [tx('Accionistas', 'Shareholders'), 'Grupo Ejemplo 100 %', tx('acta ficticia, p. 2', 'fictitious minutes, p. 2')],
    act: [tx('Última asamblea', 'Last meeting'), tx('Ordinaria anual', 'Annual ordinary'), tx('acta ficticia', 'fictitious minutes')],
    mail: [tx('Poder general', 'General power'), <>L. Soto <span className="ba-st exp">{tx('Vencido', 'Expired')}</span></>, tx('poder ficticio, p. 4', 'fictitious power, p. 4')],
    note: [tx('Comisario', 'Statutory auditor'), <span className="ba-st due">{tx('Por renovar', 'Up for renewal')}</span>, tx('acta ficticia, p. 3', 'fictitious minutes, p. 3')],
  };

  return (
    <section className="hm-sec hm-ba" aria-labelledby="hm-ba-h">
      <div className="hm-ba-copy">
        <h2 id="hm-ba-h" className="hm-h2">{tx('Hoy, la respuesta está repartida en cinco lugares.', 'Today, the answer is spread across five places.')}</h2>
        <p className="hm-lead">{tx('Escrituras en PDF, un Excel de accionistas, actas en una carpeta, poderes en el correo. Un poder vence y nadie lo nota.', 'Deeds as PDFs, a shareholder spreadsheet, minutes in a folder, powers in an inbox. A power expires and no one notices.')}</p>
        <div className="hm-seg" role="group" aria-label={tx('Comparar', 'Compare')}>
          <button type="button" aria-pressed={!after} onClick={() => choose(0)}>{tx('Como está hoy', 'As it is today')}</button>
          <button type="button" aria-pressed={after} onClick={() => choose(1)}>{tx('En Orbix', 'In Orbix')}</button>
        </div>
        <p className="hm-note">{tx('Al bajar, los papeles se acomodan en la ficha. Datos ficticios.', 'As you scroll, the papers settle into the record. Fictitious data.')}</p>
        <button type="button" className="hm-btn ghost" onClick={seeResult}>{tx('Ver el resultado', 'See the result')}</button>
      </div>

      <div ref={stage} className={`ba-stage ${manual ? 'manual' : ''}`} style={vars} aria-label={after ? tx('Ficha ordenada de Comercial, S.A. de C.V. (ficticia)', 'Ordered record for Comercial, S.A. de C.V. (fictitious)') : tx('Documentos sueltos (ficticios)', 'Loose documents (fictitious)')} role="img">
        <div className="ba-ficha" aria-hidden="true">
          <span className="ba-fh">Comercial, <em>S.A. de C.V.</em></span>
          <span className="ba-fict">{tx('Ficticio', 'Fictitious')}</span>
        </div>
        {PIECES.map((pc) => (
          <div key={pc.id} className={`ba-piece k-${pc.id}`} aria-hidden="true"
            style={{ '--x0': pc.b[0], '--y0': pc.b[1], '--w0': pc.b[2], '--h0': pc.b[3], '--r0': pc.b[4], '--x1': pc.a[0], '--y1': pc.a[1], '--w1': pc.a[2], '--h1': pc.a[3] } as React.CSSProperties}>
            <div className="ba-loose">{loose[pc.id]}</div>
            <div className="ba-row"><span className="l">{rows[pc.id][0]}</span><span className="v">{rows[pc.id][1]}</span><span className="s">{rows[pc.id][2]}</span></div>
          </div>
        ))}
      </div>

      <figure ref={shot} tabIndex={-1} className="hm-shot">
        <div className="hm-frame">
          <img src="/img/orbix-ficha.png" alt={tx('Ficha de una sociedad en Orbix: datos generales y lo que hay que atender.', 'A company record in Orbix: key facts and what needs attention.')} width="1800" height="829" loading="lazy" />
        </div>
        <figcaption>{tx('El resultado: la ficha de una sociedad en la demo. Captura con datos ficticios.', 'The result: a company record in the demo. Screenshot with fictitious data.')}</figcaption>
      </figure>
    </section>
  );
}
