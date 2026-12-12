import { useLayoutEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n';

export type Tx = (es: string, en: string) => string;
export const makeTx = (lang: Lang): Tx => (es, en) => (lang === 'es' ? es : en);

/** Formato mexicano: punto decimal, hasta dos decimales (28.56). */
export const num = (n: number, max = 2) => n.toLocaleString('es-MX', { maximumFractionDigits: max });
export const pct = (n: number, max = 2) => `${num(n, max)} %`;

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const MES_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthName = (lang: Lang, m: number) => (lang === 'es' ? MES_ES : MES_EN)[m];
/** Fecha corta, sin depender del locale del navegador: «14 ene 2027» / «14 Jan 2027». */
export const shortDate = (lang: Lang, d: Date) => `${d.getUTCDate()} ${monthName(lang, d.getUTCMonth())} ${d.getUTCFullYear()}`;

export type RevealState = 'idle' | 'armed' | 'seen';
/**
 * Aparición al entrar en pantalla, una sola vez. Mejora progresiva: el contenido es visible por omisión ('idle');
 * solo se oculta ('armed') si hay IntersectionObserver, no se pidió reducir el movimiento y el elemento está fuera de pantalla.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [state, setState] = useState<RevealState>('idle');
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined' || reducedMotion()) { setState('seen'); return; }
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.9 && r.bottom > 0) { setState('seen'); return; }
    setState('armed');
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setState('seen'); io.disconnect(); } }, { rootMargin: '0px 0px -12% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, state] as const;
}
