import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Lang } from '../i18n';
import Home from '../Home';
import type { SiteContent } from './content';

export type Device = 'desktop' | 'tablet' | 'mobile';
export const DEVICE_WIDTH: Record<Device, number> = { desktop: 1280, tablet: 820, mobile: 390 };
const SRC = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body></body></html>';
const noop = () => {};

/** Copia las hojas de estilo de la app dentro del iframe (y las vuelve a copiar si cambian, p. ej. en desarrollo). */
function syncStyles(doc: Document) {
  doc.head.querySelectorAll('[data-copied]').forEach((n) => n.remove());
  document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((n) => {
    const c = n.cloneNode(true) as HTMLElement;
    c.setAttribute('data-copied', '');
    doc.head.appendChild(c);
  });
}

/**
 * Vista previa real de la página de inicio con el borrador, dentro de un iframe del mismo origen
 * (así las reglas responsivas responden al ancho del dispositivo elegido). Se escala para caber.
 * Un clic en un texto editable lo selecciona en la barra lateral; los enlaces y el acceso no hacen nada.
 */
export default function Preview({ content, lang, setLang, device, selected, onPick }: { content: SiteContent; lang: Lang; setLang: (l: Lang) => void; device: Device; selected: string | null; onPick: (id: string) => void }) {
  const pane = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState({ w: 900, h: 700 });
  const [mount, setMount] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const el = pane.current; if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const setup = () => {
    const doc = frame.current?.contentDocument; if (!doc || !doc.body) return;
    syncStyles(doc);
    const hl = doc.createElement('style'); hl.id = 'se-hl'; doc.head.appendChild(hl);
    doc.body.style.margin = '0';
    let root = doc.getElementById('preview-root');
    if (!root) { root = doc.createElement('div'); root.id = 'preview-root'; doc.body.appendChild(root); }
    setMount(root);
  };

  // Estilos de la app que cambian (Vite en desarrollo) → se copian otra vez.
  useEffect(() => {
    if (!mount) return;
    const doc = mount.ownerDocument;
    const mo = new MutationObserver(() => { const hl = doc.getElementById('se-hl'); syncStyles(doc); if (hl) doc.head.appendChild(hl); });
    mo.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, [mount]);

  useEffect(() => { if (mount) mount.ownerDocument.documentElement.lang = lang; }, [mount, lang]);

  // Resalta el texto seleccionado y lo trae a la vista dentro del iframe.
  useEffect(() => {
    if (!mount) return;
    const doc = mount.ownerDocument;
    const hl = doc.getElementById('se-hl');
    const sel = selected ? `[data-edit="${CSS.escape(selected)}"]` : '';
    if (hl) hl.textContent = sel ? `${sel}{outline:2px solid #236B58!important;outline-offset:3px;border-radius:2px}` : '';
    if (!sel) return;
    const el = doc.querySelector(sel) as HTMLElement | null;
    const win = doc.defaultView;
    if (el && win) {
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > win.innerHeight) el.scrollIntoView({ block: 'center', behavior: 'auto' });
    }
  }, [mount, selected, content, lang]);

  const devW = DEVICE_WIDTH[device];
  const pad = 24;
  const scale = Math.min(1, Math.max(0.2, (size.w - pad * 2) / devW));
  const visH = Math.max(200, size.h - pad * 2);

  const onClickCapture = (e: React.MouseEvent) => {
    const t = e.target as Element;
    if (t.closest('a')) e.preventDefault();
    const ed = t.closest('[data-edit]');
    if (ed) onPick(ed.getAttribute('data-edit')!);
  };

  return (
    <div ref={pane} className="se-pane">
      <div className="se-frame" style={{ width: devW * scale, height: visH }}>
        <iframe ref={frame} title="Vista previa de la página de inicio" srcDoc={SRC} onLoad={setup}
          style={{ width: devW, height: visH / scale, transform: `scale(${scale})` }} />
      </div>
      {mount && createPortal(
        <div className="hm-preview" onClickCapture={onClickCapture}>
          <Home lang={lang} setLang={setLang} onDemo={noop} onLogin={noop} onSignedIn={noop} signedIn={false} content={content} preview />
        </div>, mount)}
    </div>
  );
}
