/**
 * Conector a Docling (MIT, docling-project) vía su servidor HTTP "docling-serve".
 * Docling corre en Python, fuera del navegador: el usuario lo abre en su computadora
 * (por defecto http://localhost:5001) o usa un servidor propio. La app solo le envía el archivo
 * y recibe el texto en Markdown (con tablas y títulos). La clave, si existe, vive solo en esta pestaña.
 */
export interface DoclingCfg { url: string; ocr: boolean; tables: 'fast' | 'accurate' }
export interface DoclingResult { ok: boolean; text: string; seconds: number; reason?: string }

const KEY = 'orbix-docling-key';
export const getDoclingKey = () => (typeof sessionStorage === 'undefined' ? '' : sessionStorage.getItem(KEY) ?? '');
export const setDoclingKey = (k: string) => (k.trim() ? sessionStorage.setItem(KEY, k.trim()) : sessionStorage.removeItem(KEY));

const base = (u: string) => (u || 'http://localhost:5001').replace(/\/+$/, '');
const headers = (): Record<string, string> => { const k = getDoclingKey(); return k ? { 'X-Api-Key': k } : {}; };
const unreachable = (u: string) => `No se encontró Docling en ${base(u)}. Ábralo (docling-serve run) y vuelva a intentar; mientras tanto se usa la lectura del navegador.`;

/** Quita imágenes incrustadas y deja el Markdown legible para las reglas de extracción. */
export function cleanMarkdown(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\((?:data:[^)]+|[^)]*)\)/g, '')
    .replace(/<!--\s*image\s*-->/gi, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function doclingHealth(cfg: DoclingCfg): Promise<string> {
  const r = await fetch(`${base(cfg.url)}/health`, { headers: headers() }).catch(() => { throw new Error(unreachable(cfg.url)); });
  if (r.status === 401 || r.status === 403) throw new Error('Docling respondió, pero pide una clave (X-Api-Key) válida.');
  if (!r.ok) throw new Error(`Docling respondió con un error (${r.status}).`);
  return `Docling está disponible en ${base(cfg.url)}.`;
}

export async function convertWithDocling(file: Blob, name: string, cfg: DoclingCfg): Promise<DoclingResult> {
  const fd = new FormData();
  fd.append('files', file, name);
  fd.append('to_formats', 'md');
  fd.append('do_ocr', String(cfg.ocr));
  fd.append('ocr_lang', 'es');
  fd.append('table_mode', cfg.tables);
  fd.append('image_export_mode', 'placeholder');
  const t0 = performance.now();
  const r = await fetch(`${base(cfg.url)}/v1/convert/file`, { method: 'POST', body: fd, headers: headers() }).catch(() => { throw new Error(unreachable(cfg.url)); });
  if (r.status === 401 || r.status === 403) throw new Error('Docling pide una clave válida (Ajustes › Docling).');
  if (r.status === 413) throw new Error('El archivo excede el tamaño que acepta el servidor de Docling.');
  if (!r.ok) throw new Error(`Docling respondió con un error (${r.status}).`);
  const data = await r.json();
  const md = String(data?.document?.md_content ?? '');
  const seconds = Number(data?.processing_time ?? (performance.now() - t0) / 1000);
  const text = cleanMarkdown(md);
  if (data?.status === 'failure' || !text) return { ok: false, text: '', seconds, reason: `Docling no pudo leer el documento${data?.errors?.length ? `: ${JSON.stringify(data.errors).slice(0, 200)}` : '.'}` };
  return { ok: true, text, seconds, reason: data?.status === 'partial_success' ? 'Docling leyó el documento solo en parte; revise que no falten páginas.' : undefined };
}
