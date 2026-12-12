import { useRef, useState } from 'react';
import type { Lang } from '../i18n';
import { makeTx, monthName, shortDate } from './util';

const DAY = 86400000;
const START = Date.UTC(2026, 11, 1);
const END = Date.UTC(2027, 11, 31);
const SPAN = Math.round((END - START) / DAY);
const WARN = 60; // días de aviso antes del vencimiento (ilustrativo)
const dayOf = (y: number, m: number, d: number) => Math.round((Date.UTC(y, m, d) - START) / DAY);
const dateOf = (v: number) => new Date(START + v * DAY);

interface Ev { id: string; what: [string, string]; who: string; due: number }
const EVENTS: Ev[] = [
  { id: 'p', what: ['Poder general de A. Ruiz', 'A. Ruiz’s general power'], who: 'Tech, S.A.P.I. de C.V.', due: dayOf(2027, 0, 14) },
  { id: 'a', what: ['Asamblea anual', 'Annual meeting'], who: 'Grupo Ejemplo, S.A.P.I. de C.V.', due: dayOf(2027, 3, 30) },
  { id: 'g', what: ['Gerentes', 'Managers'], who: 'Servicios, S. de R.L.', due: dayOf(2027, 7, 31) },
  { id: 'c', what: ['Comisario', 'Statutory auditor'], who: 'Comercial, S.A. de C.V.', due: dayOf(2027, 10, 30) },
];
type St = 'ok' | 'due' | 'exp';
const status = (today: number, due: number): St => (today > due ? 'exp' : due - today <= WARN ? 'due' : 'ok');
const at = (v: number) => `${(v / SPAN) * 100}%`;

export default function Timeline({ lang }: { lang: Lang }) {
  const tx = makeTx(lang);
  const [today, setToday] = useState(14);
  const track = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const label = (s: St) => (s === 'ok' ? tx('Vigente', 'Current') : s === 'due' ? tx('Por vencer', 'Expiring') : tx('Vencido', 'Expired'));
  const clampDay = (v: number) => Math.max(0, Math.min(SPAN, Math.round(v)));
  const set = (v: number) => setToday(clampDay(v));
  const nudge = (d: number) => setToday((t) => clampDay(t + d));
  const fromX = (x: number) => { const r = track.current!.getBoundingClientRect(); set(((x - r.left) / r.width) * SPAN); };

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    fromX(e.clientX); handle.current?.focus({ preventScroll: true });
  };
  const onMove = (e: React.PointerEvent) => { if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) fromX(e.clientX); };
  const onKey = (e: React.KeyboardEvent) => {
    const step: Record<string, number> = { ArrowRight: 7, ArrowUp: 7, ArrowLeft: -7, ArrowDown: -7, PageUp: 30, PageDown: -30 };
    if (e.key in step) { e.preventDefault(); nudge(step[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); set(0); }
    else if (e.key === 'End') { e.preventDefault(); set(SPAN); }
  };

  const months = Array.from({ length: 13 }, (_, i) => { const m = (11 + i) % 12; const y = i === 0 ? 2026 : 2027; return { m, y, v: dayOf(y, m, 1) }; });
  const sts = EVENTS.map((e) => status(today, e.due));
  const nDue = sts.filter((s) => s === 'due').length, nExp = sts.filter((s) => s === 'exp').length;
  const when = shortDate(lang, dateOf(today));

  return (
    <section className="hm-sec hm-tl" aria-labelledby="hm-tl-h">
      <div className="hm-split">
        <h2 id="hm-tl-h" className="hm-h2">{tx('Lo que vence, antes de que urja.', 'What expires, before it becomes urgent.')}</h2>
        <p className="hm-lead">{tx('Poderes, consejos y comisarios por renovar y asambleas pendientes, en una sola línea de tiempo.', 'Powers, boards and auditors up for renewal and pending meetings, on one timeline.')}</p>
      </div>

      <div className="tl-panel">
        <div className="tl-head">
          <span className="tl-today">{tx('Hoy', 'Today')}: <b>{when}</b></span>
          <span className="tl-sum" aria-live="polite">{tx(`${nDue} por vencer · ${nExp} vencidos`, `${nDue} expiring · ${nExp} expired`)}</span>
          <span className="tl-fict">{tx('Fechas ficticias', 'Fictitious dates')}</span>
        </div>

        <div className="tl-body">
          <div className="tl-track" ref={track} onPointerDown={onDown} onPointerMove={onMove}>
            <div className="tl-axis" aria-hidden="true">
              {months.map((mo) => (
                <span key={mo.v} className="tl-tick" style={{ left: at(mo.v) }}>{monthName(lang, mo.m)}{mo.m === 0 || mo.v === 0 ? <small> {mo.y}</small> : null}</span>
              ))}
            </div>
            <ol className="tl-lanes">
              {EVENTS.map((e, i) => {
                const s = sts[i];
                return (
                  <li key={e.id} className={`tl-lane st-${s}`}>
                    <div className="tl-bar" aria-hidden="true">
                      <span className="ok" style={{ left: 0, width: at(Math.max(0, e.due - WARN)) }} />
                      <span className="warn" style={{ left: at(Math.max(0, e.due - WARN)), width: at(Math.min(WARN, e.due)) }} />
                      <span className="after" style={{ left: at(e.due), right: 0 }} />
                      <i className="tl-mark" style={{ left: at(e.due) }} />
                    </div>
                    <div className="tl-info">
                      <span className="tl-what">{tx(e.what[0], e.what[1])}<small>{e.who} · {tx('vence', 'due')} {shortDate(lang, dateOf(e.due))}</small></span>
                      <span className={`tl-st st-${s}`}><i aria-hidden="true" />{label(s)}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="tl-now" style={{ left: at(today) }} aria-hidden="true" />
            <div ref={handle} className="tl-handle" style={{ left: at(today) }} role="slider" tabIndex={0}
              aria-label={tx('Fecha de hoy en la línea de tiempo', 'Today’s date on the timeline')}
              aria-valuemin={0} aria-valuemax={SPAN} aria-valuenow={today} aria-valuetext={`${when}. ${tx(`${nDue} por vencer, ${nExp} vencidos`, `${nDue} expiring, ${nExp} expired`)}`}
              onKeyDown={onKey}>
              <span>{tx('hoy', 'today')}</span>
            </div>
          </div>
        </div>
        <p className="hm-note tl-help">{tx('Arrastra «hoy» o usa las flechas del teclado. El aviso empieza 60 días antes (ejemplo).', 'Drag “today” or use the arrow keys. The warning starts 60 days ahead (example).')}</p>
      </div>
    </section>
  );
}
